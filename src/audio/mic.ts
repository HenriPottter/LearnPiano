import { audioCtx, soundingUntil } from './engine.ts'
import { Detector, type Frame, type Onset } from './detector.ts'
import { store } from '../state/store.ts'

export type MicState = 'off' | 'starting' | 'on' | 'denied' | 'unavailable'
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

export async function startMic(): Promise<boolean> {
  if (state === 'on') return true
  if (!micSupported()) { set('unavailable'); return false }
  set('starting')
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      // Sprachfilter würden Klaviertöne verfälschen
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    })
  } catch (e) {
    set((e as DOMException).name === 'NotFoundError' ? 'unavailable' : 'denied')
    return false
  }
  // iOS: gleichzeitige Aufnahme und Wiedergabe ausdrücklich anfordern
  const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession
  if (session) session.type = 'play-and-record'
  const c = audioCtx()
  if (c.state !== 'running') await c.resume().catch(() => {})
  source = c.createMediaStreamSource(stream)
  analyser = c.createAnalyser()
  analyser.fftSize = 8192
  analyser.smoothingTimeConstant = 0
  source.connect(analyser)
  const s = store.get().settings
  detector = new Detector(c.sampleRate, { a4: s.a4, gate: s.gate })
  stream.getAudioTracks()[0]?.addEventListener('ended', () => stopMic())
  clearInterval(timer)
  timer = window.setInterval(tick, 22)
  set('on')
  return true
}

function tick() {
  if (!analyser || !detector || !listeners.size) return
  const c = audioCtx()
  if (c.state !== 'running') return
  analyser.getFloatTimeDomainData(buf)
  const f = detector.process(buf, c.currentTime)
  // Eigene Wiedergabe aus dem Lautsprecher nicht als Spiel werten
  if (!store.get().settings.headphones && c.currentTime < soundingUntil + 0.12) f.onsets = []
  listeners.forEach((l) => l(f))
}

export function stopMic() {
  clearInterval(timer)
  stream?.getTracks().forEach((t) => t.stop())
  source?.disconnect()
  stream = source = analyser = detector = null
  const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession
  if (session) session.type = 'playback'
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
  users++
  clearTimeout(idle)
  if (state !== 'on' && state !== 'starting' && state !== 'denied') void startMic()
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
    else if (users && state === 'off') void startMic()
  })
}
