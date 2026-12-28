import { audioCtx, freshAudio, markStale, soundingUntil } from './engine.ts'
import { Detector, type Frame } from './detector.ts'
import { betterMic, micKind, type MicInfo } from './device.ts'
import { HornDetector } from './mono.ts'
import { RateFit } from './rate.ts'
import { setSettings, store, tuningOf } from '../state/store.ts'

/** denied: nicht erlaubt, lost: erlaubt, aber gerade nicht zu bekommen, unavailable: kein Mikrofon vorhanden */
export type MicState = 'off' | 'starting' | 'on' | 'denied' | 'lost' | 'unavailable'
type Listener = (f: Frame) => void

let stream: MediaStream | null = null
let source: MediaStreamAudioSourceNode | null = null
let analyser: AnalyserNode | null = null
let detector: Detector | HornDetector | null = null
let timer = 0
let state: MicState = 'off'
const listeners = new Set<Listener>()
const stateListeners = new Set<(s: MicState) => void>()
let fit = new RateFit(48000)
let raw = new Float32Array(fit.size)

/** Das Mikrofon, das zuhört oder zuletzt zugehört hat */
let info: MicInfo | null = null

export const micState = () => state
export const micInfo = () => info
export function onMicState(f: (s: MicState) => void) {
  stateListeners.add(f)
  return () => { stateListeners.delete(f) }
}
/** Beim Wechsel des Mikrofons bleibt die Anzeige auf „hört zu“, sonst begänne eine laufende Übung von vorn */
let quiet = false
function set(s: MicState) {
  state = s
  if (quiet && s === 'starting') return
  quiet = false
  stateListeners.forEach((f) => f(s))
}

export const micSupported = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

/** iOS: Art der Tonnutzung. Mit 'playback' klingt die App auch bei stummgeschaltetem Gerät, nimmt aber nicht auf. */
function useSession(type: 'playback' | 'play-and-record' | 'auto') {
  const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession
  try { if (session) session.type = type } catch { /* Gerät lässt die Art nicht zu */ }
}
const listen = (id?: string) => navigator.mediaDevices.getUserMedia({
  // Sprachfilter würden Klaviertöne verfälschen
  audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, ...(id ? { deviceId: { exact: id } } : {}) },
})
const nameOf = (e: unknown) => (e as DOMException | null)?.name
const halt = (s: MediaStream | null) => s?.getTracks().forEach((t) => t.stop())
const devices = async () => { try { return await navigator.mediaDevices.enumerateDevices() } catch { return [] } }

/** Kennung des eingebauten Mikrofons, solange es statt eines Headsets zuhören soll */
let pinned: string | undefined
/** Das eingebaute Mikrofon blieb mit Headset stumm: dann lieber das, was das Gerät vorgibt */
let mute = false
/** Zuletzt gesehene Geräte, damit dieselbe Meldung nicht zweimal umschaltet */
let seen = ''
const signature = (list: MediaDeviceInfo[]) => list.filter((d) => d.kind === 'audioinput').map((d) => d.deviceId).sort().join()

/**
 * Holt das Mikrofon. Mit verbundenen AirPods gibt das System deren Mikrofon heraus. Es ist für Sprache gebaut
 * und unterdrückt das Klavier, deshalb wird dann ausdrücklich das eingebaute verlangt.
 */
async function pick(id: number): Promise<MediaStream> {
  const own = store.get().settings.micFrom === 'builtin' && !mute
  let got: MediaStream | null = null
  if (own && pinned) {
    try { got = await listen(pinned) } catch (e) {
      if (nameOf(e) !== 'OverconstrainedError' && nameOf(e) !== 'NotFoundError') throw e
      pinned = undefined
    }
  }
  got ??= await listen()
  if (!own || pinned || id !== run) return got
  const list = await devices()
  seen = signature(list)
  const better = betterMic(got.getAudioTracks()[0]?.label ?? '', list)
  if (!better || id !== run) return got
  // iOS gibt nur ein Mikrofon auf einmal frei
  halt(got)
  try {
    got = await listen(better.deviceId)
    pinned = better.deviceId
    return got
  } catch { return listen() }
}

/** Kennung des letzten Starts: Ein Stopp währenddessen macht ihn ungültig */
let run = 0
let opening: Promise<boolean> | null = null
let startedAt = 0

/** Muss für eine erneute Nachfrage direkt aus einem Fingertipp heraus aufgerufen werden */
export function startMic(): Promise<boolean> {
  if (state === 'on') return Promise.resolve(true)
  if (opening) return opening
  const p: Promise<boolean> = open().finally(() => { if (opening === p) opening = null })
  opening = p
  return p
}

async function open(): Promise<boolean> {
  if (!micSupported()) { set('unavailable'); return false }
  const id = ++run
  set('starting')
  // Vor der Anfrage umstellen: Solange nur Wiedergabe eingestellt ist, lehnt Safari das Mikrofon ohne Nachfrage ab
  useSession('play-and-record')
  let got: MediaStream | null = null
  try {
    try { got = await pick(id) } catch (e) {
      if (nameOf(e) !== 'InvalidStateError' || id !== run) throw e
      useSession('auto')
      got = await pick(id)
    }
    if (id !== run) { halt(got); return false }
    const c = freshAudio()
    if (c.state !== 'running') void c.resume().catch(() => {})
    stream = got
    source = c.createMediaStreamSource(got)
    analyser = c.createAnalyser()
    fit = new RateFit(c.sampleRate)
    if (raw.length !== fit.size) raw = new Float32Array(fit.size)
    analyser.fftSize = fit.size
    analyser.smoothingTimeConstant = 0
    source.connect(analyser)
    detector = ears()
  } catch (e) {
    halt(got)
    if (id !== run) return false
    drop()
    set(nameOf(e) === 'NotFoundError' ? 'unavailable' : nameOf(e) === 'NotAllowedError' || nameOf(e) === 'SecurityError' ? 'denied' : 'lost')
    return false
  }
  // Anruf, andere App oder gezogenes Headset: Das Betriebssystem kann das Mikrofon jederzeit wegnehmen
  const track = got.getAudioTracks()[0]
  const mine = got
  track?.addEventListener('ended', () => { if (stream === mine) regain() })
  track?.addEventListener('mute', () => { window.setTimeout(() => { if (stream === mine && track.muted) regain() }, 2500) })
  info = track?.label ? { name: track.label, kind: micKind(track.label) } : null
  startedAt = sounded = Date.now()
  proved = false
  clearInterval(timer)
  timer = window.setInterval(tick, 22)
  set('on')
  // Während der Nachfrage in den Hintergrund gegangen
  if (document.visibilityState === 'hidden') stopMic()
  // Schon während der Auswahl wieder weggenommen: Das Ereignis dazu ist dann verpasst
  else if (track?.readyState === 'ended') regain()
  return micState() === 'on'
}

/** Mikrofon wurde weggenommen: einmal von selbst zurückholen, danach mit dem nächsten Fingertipp */
function regain() {
  const quick = Date.now() - startedAt < 8000
  if (users && !quick) { reopen(); return }
  stopMic()
  if (users && document.visibilityState !== 'hidden') set('lost')
}

/** Mikrofon mitten im Betrieb neu holen, zum Beispiel nach einem Gerätewechsel */
function reopen() {
  if (document.visibilityState === 'hidden') { stopMic(); return }
  run++
  opening = null
  drop(true)
  state = 'off'
  quiet = true
  void startMic()
}

/** Mikrofon erlaubt, aber es kommt nichts an: einmal mit neuem Klangkanal versuchen, danach ehrlich melden */
function revive() {
  markStale()
  const again = revived
  stopMic()
  revived = !again
  if (!users && !listeners.size) return
  if (again) set('lost')
  else void startMic()
}

/** Die Erkennung für das gewählte Instrument */
function ears() {
  const s = store.get()
  return s.instrument === 'trumpet' ? new HornDetector(fit.rate, tuningOf(s)) : new Detector(fit.rate, tuningOf(s))
}

let woke = 0
/** Letzter Zeitpunkt, zu dem überhaupt ein Signal kam */
let sounded = 0
/** Seit dem Start kam schon ein Signal */
let proved = false
/** Der Versuch mit neuem Klangkanal ist verbraucht, bis wieder ein Signal kommt */
let revived = false
/** Stand der Klanguhr beim letzten Blick */
let clock = -1
function tick() {
  if (!analyser || !detector || !listeners.size) return
  const c = audioCtx()
  if (c.state !== 'running') {
    // Nach einer Unterbrechung hält iOS den Ton an, ohne ihn selbst wieder zu starten
    if (Date.now() - woke > 1000) { woke = Date.now(); void c.resume().catch(() => {}) }
    if (Date.now() - sounded > 3000) revive()
    return
  }
  // Nach dem Hintergrund meldet Safari den Kanal manchmal als laufend, obwohl seine Uhr steht
  const moves = c.currentTime !== clock
  clock = c.currentTime
  analyser.getFloatTimeDomainData(raw)
  // Ein echtes Mikrofon rauscht immer. Völlige Stille heißt: Das festgelegte Mikrofon liefert mit Headset nichts.
  const live = raw.some((v) => v !== 0)
  if (live && moves) { sounded = Date.now(); proved = true; revived = false }
  else if (Date.now() - sounded > 3000) {
    if (!live && pinned) { mute = true; pinned = undefined; reopen(); return }
    // Headsets dürfen in Pausen ganz still sein. Sonst gilt Stille nur vor dem ersten Signal als Ausfall.
    if (live || (!proved && info?.kind !== 'headset')) { revive(); return }
  }
  const f = detector.process(fit.fit(raw), c.currentTime)
  // Eigene Wiedergabe aus dem Lautsprecher nicht als Spiel werten
  if (!store.get().settings.headphones && c.currentTime < soundingUntil + 0.12) { f.onsets = []; f.pitch = null }
  listeners.forEach((l) => l(f))
}

function drop(swap = false) {
  clearInterval(timer)
  halt(stream)
  source?.disconnect()
  stream = source = analyser = detector = null
  if (!swap) useSession('playback')
}

export function stopMic() {
  quiet = false
  run++
  opening = null
  drop()
  if (state !== 'off') set('off')
}

export function onFrame(l: Listener) {
  if (!listeners.size) { detector?.reset(); sounded = Date.now() }
  listeners.add(l)
  return () => { listeners.delete(l) }
}

/** Nach dem Wechsel des Instruments, der Stimmung oder der Empfindlichkeit */
export function applyMicSettings() {
  const s = store.get()
  if (!detector) return
  if (detector instanceof HornDetector !== (s.instrument === 'trumpet')) { detector = ears(); return }
  const { a4, gate } = tuningOf(s)
  detector.gate = gate
  if (detector.a4 !== a4) detector.setTuning(a4)
}

/** Schätzt die Stimmung (Kammerton) aus einem gehaltenen Ton nahe `midi` */
export function measurePitch(midi: number): number | null {
  if (!analyser) return null
  analyser.getFloatTimeDomainData(raw)
  return estimateHz(fit.fit(raw), fit.rate, midi)
}

/** Autokorrelation mit parabolischer Interpolation im Umkreis von ±80 Cent */
export function estimateHz(b: Float32Array, sr: number, midi: number, a4 = 440): number | null {
  const f0 = a4 * 2 ** ((midi - 69) / 12)
  const lo = Math.floor(sr / (f0 * 2 ** (0.8 / 12)))
  const hi = Math.ceil(sr / (f0 * 2 ** (-0.8 / 12)))
  const n = b.length
  // Mehrere Perioden zusammenfassen erhöht die Genauigkeit
  const k = Math.max(1, Math.min(8, Math.floor(2400 / hi)))
  let best = -Infinity
  let bi = 0
  const val = (lag: number) => {
    let s = 0
    let e1 = 0
    let e2 = 0
    for (let i = 0; i + lag < n; i++) { s += b[i] * b[i + lag]; e1 += b[i] ** 2; e2 += b[i + lag] ** 2 }
    return s / Math.sqrt(e1 * e2 + 1e-12)
  }
  for (let lag = lo * k; lag <= hi * k; lag++) {
    const v = val(lag)
    if (v > best) { best = v; bi = lag }
  }
  if (best < 0.7 || bi <= lo * k || bi >= hi * k) return null
  const y0 = val(bi - 1)
  const y1 = best
  const y2 = val(bi + 1)
  const d = (y0 - y2) / (2 * (y0 - 2 * y1 + y2))
  return (sr * k) / (bi + d)
}

let users = 0
let idle = 0
/** Mikrofon für einen Bildschirm anfordern; bleibt danach kurz an, damit Wechsel nicht jedes Mal neu starten */
export function acquireMic(): () => void {
  const free = need()
  if (state === 'off' || state === 'lost') void startMic()
  return free
}
/** Auf Wunsch erneut anfragen, direkt aus dem Fingertipp heraus */
export async function retryMic(): Promise<boolean> {
  const free = need()
  try { return await startMic() } finally { free() }
}
/** Schalter in den Einstellungen: Aus heißt sofort aus */
export function switchMic(useMic: boolean) {
  setSettings({ useMic })
  if (useMic) void retryMic()
  else { clearTimeout(idle); stopMic() }
}
/** Einstellung, ob das eingebaute oder das vom Gerät gewählte Mikrofon zuhört */
export function chooseMic(micFrom: 'builtin' | 'system') {
  setSettings({ micFrom })
  pinned = undefined
  mute = false
  if (state === 'on') reopen()
}
function need(): () => void {
  users++
  clearTimeout(idle)
  let freed = false
  return () => {
    if (freed) return
    freed = true
    users--
    if (!users) idle = window.setTimeout(stopMic, 45_000)
  }
}

if (typeof document !== 'undefined') {
  // Im Hintergrund nicht lauschen; beim Zurückkehren weitermachen, falls noch gebraucht
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { if (state === 'on' || state === 'starting') stopMic() }
    // Auch nach einer Ablehnung: Vielleicht wurde der Zugriff gerade in den Geräteeinstellungen erlaubt
    else if (users && (state === 'off' || state === 'lost' || state === 'denied')) void startMic()
  })
  document.addEventListener('click', () => { if (users && state === 'lost') void startMic() }, true)
  // AirPods auf- oder abgesetzt. Nur neu holen, wenn dadurch ein anderes Mikrofon zuhören soll.
  let wait = 0
  navigator.mediaDevices?.addEventListener?.('devicechange', () => {
    clearTimeout(wait)
    wait = window.setTimeout(async () => {
      const list = await devices()
      const now = signature(list)
      if (now === seen) return
      seen = now
      pinned = undefined
      mute = false
      if (state === 'on' && store.get().settings.micFrom === 'builtin' && betterMic(info?.name ?? '', list)) reopen()
    }, 800)
  })
}
