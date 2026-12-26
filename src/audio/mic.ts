import { audioCtx, soundingUntil } from './engine.ts'
import { Detector, type Frame, type Onset } from './detector.ts'
import { setSettings, store } from '../state/store.ts'

/** denied: nicht erlaubt, lost: erlaubt, aber gerade nicht zu bekommen, unavailable: kein Mikrofon vorhanden */
export type MicState = 'off' | 'starting' | 'on' | 'denied' | 'lost' | 'unavailable'
type Listener = (f: Frame) => void

let stream: MediaStream | null = null
let source: MediaStreamAudioSourceNode | null = null
let analyser: AnalyserNode | null = null
let detector: Detector | null = null
let timer = 0
let state: MicState = 'off'
const listeners = new Set<Listener>()
const stateListeners = new Set<(s: MicState) => void>()
const buf = new Float32Array(8192)

export const micState = () => state
export function onMicState(f: (s: MicState) => void) {
  stateListeners.add(f)
  return () => { stateListeners.delete(f) }
}
function set(s: MicState) {
  state = s
  stateListeners.forEach((f) => f(s))
}

export const micSupported = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

/** iOS: Art der Tonnutzung. Mit 'playback' klingt die App auch bei stummgeschaltetem Gerät, nimmt aber nicht auf. */
function useSession(type: 'playback' | 'play-and-record' | 'auto') {
  const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession
  try { if (session) session.type = type } catch { /* Gerät lässt die Art nicht zu */ }
}
const listen = () => navigator.mediaDevices.getUserMedia({
  // Sprachfilter würden Klaviertöne verfälschen
  audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
})
const nameOf = (e: unknown) => (e as DOMException | null)?.name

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
    try { got = await listen() } catch (e) {
      if (nameOf(e) !== 'InvalidStateError' || id !== run) throw e
      useSession('auto')
      got = await listen()
    }
    if (id !== run) { got.getTracks().forEach((t) => t.stop()); return false }
    const c = audioCtx()
    if (c.state !== 'running') void c.resume().catch(() => {})
    stream = got
    source = c.createMediaStreamSource(got)
    analyser = c.createAnalyser()
    analyser.fftSize = 8192
    analyser.smoothingTimeConstant = 0
    source.connect(analyser)
    const s = store.get().settings
    detector = new Detector(c.sampleRate, { a4: s.a4, gate: s.gate })
  } catch (e) {
    got?.getTracks().forEach((t) => t.stop())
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
  startedAt = Date.now()
  clearInterval(timer)
  timer = window.setInterval(tick, 22)
  set('on')
  // Während der Nachfrage in den Hintergrund gegangen
  if (document.visibilityState === 'hidden') stopMic()
  return true
}

/** Mikrofon wurde weggenommen: einmal von selbst zurückholen, danach mit dem nächsten Fingertipp */
function regain() {
  const quick = Date.now() - startedAt < 8000
  stopMic()
  if (!users || document.visibilityState === 'hidden') return
  if (quick) set('lost')
  else void startMic()
}

let woke = 0
function tick() {
  if (!analyser || !detector || !listeners.size) return
  const c = audioCtx()
  if (c.state !== 'running') {
    // Nach einer Unterbrechung hält iOS den Ton an, ohne ihn selbst wieder zu starten
    if (Date.now() - woke > 1000) { woke = Date.now(); void c.resume().catch(() => {}) }
    return
  }
  analyser.getFloatTimeDomainData(buf)
  const f = detector.process(buf, c.currentTime)
  // Eigene Wiedergabe aus dem Lautsprecher nicht als Spiel werten
  if (!store.get().settings.headphones && c.currentTime < soundingUntil + 0.12) f.onsets = []
  listeners.forEach((l) => l(f))
}

function drop() {
  clearInterval(timer)
  stream?.getTracks().forEach((t) => t.stop())
  source?.disconnect()
  stream = source = analyser = detector = null
  useSession('playback')
}

export function stopMic() {
  run++
  opening = null
  drop()
  if (state !== 'off') set('off')
}

export function onFrame(l: Listener) {
  if (!listeners.size) detector?.reset()
  listeners.add(l)
  return () => { listeners.delete(l) }
}

export function applyMicSettings() {
  const s = store.get().settings
  if (!detector) return
  detector.gate = s.gate
  if (detector.a4 !== s.a4) detector.setTuning(s.a4)
}

export type { Frame, Onset }

/** Schätzt die Stimmung (Kammerton) aus einem gehaltenen Ton nahe `midi` */
export function measurePitch(midi: number): number | null {
  if (!analyser) return null
  const c = audioCtx()
  analyser.getFloatTimeDomainData(buf)
  return estimateHz(buf, c.sampleRate, midi)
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
    if (document.visibilityState === 'hidden') { if (state === 'on') stopMic() }
    // Auch nach einer Ablehnung: Vielleicht wurde der Zugriff gerade in den Geräteeinstellungen erlaubt
    else if (users && (state === 'off' || state === 'lost' || state === 'denied')) void startMic()
  })
  document.addEventListener('click', () => { if (users && state === 'lost') void startMic() }, true)
}
