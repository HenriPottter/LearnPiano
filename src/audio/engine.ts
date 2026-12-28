import { store } from '../state/store.ts'
import type { Instrument } from '../state/model.ts'

/** Klingende Tonhöhen, für die eine Aufnahme vorliegt: Salamander Grand Piano und VSCO 2 CE Trompete */
const SAMPLES: Record<Instrument, number[]> = {
  piano: Array.from({ length: 26 }, (_, i) => 27 + i * 3).filter((m) => m <= 102),
  trumpet: [53, 57, 60, 63, 67, 70, 74, 77, 81, 84],
}
const FOLDER: Record<Instrument, string> = { piano: 'samples', trumpet: 'trompete' }

let ctx: AudioContext | null = null
let master: GainNode
let piano: GainNode
let clicks: GainNode
type Voice = Map<number, { buf: AudioBuffer; offset: number }>
const buffers: Record<Instrument, Voice> = { piano: new Map(), trumpet: new Map() }
const loading: Partial<Record<Instrument, Promise<void>>> = {}
interface Playing { src: AudioScheduledSourceNode; gain: GainNode; end: number }
const active = new Set<Playing>()

/** Bis zu diesem Zeitpunkt klingt eigener Ton aus dem Lautsprecher (für das Mikrofon wichtig) */
export let soundingUntil = 0

export function audioCtx(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' })
    master = ctx.createGain()
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -12
    comp.ratio.value = 4
    master.connect(comp).connect(ctx.destination)
    piano = ctx.createGain()
    piano.connect(master)
    clicks = ctx.createGain()
    clicks.connect(master)
    applyVolume()
  }
  return ctx
}

/** Die App war im Hintergrund: Safari lässt den Klangkanal danach manchmal stumm oder mit stehender Uhr zurück */
let stale = false
export const markStale = () => { stale = true }
const freshListeners = new Set<() => void>()
/** Meldet einen neuen Klangkanal. Seine Uhr beginnt bei null, was im Takt läuft, muss deshalb anhalten. */
export function onFreshAudio(f: () => void) {
  freshListeners.add(f)
  return () => { freshListeners.delete(f) }
}
/** Ersetzt den Klangkanal, wenn der alte nicht mehr verlässlich ist. Geladene Aufnahmen gelten weiter. */
export function freshAudio(): AudioContext {
  if (stale && ctx) {
    const old = ctx
    ctx = null
    active.clear()
    soundingUntil = 0
    void old.close().catch(() => {})
    audioCtx()
    freshListeners.forEach((f) => f())
  }
  stale = false
  return audioCtx()
}

let drift = 0
/** Klangzeit für bewegte Bilder: Manche Geräte zählen sie nur in groben Schritten weiter, das würde ruckeln */
export function smoothNow(): number {
  const wall = performance.now() / 1000
  const d = audioCtx().currentTime - wall
  drift = Math.abs(d - drift) > 0.06 ? d : drift + (d - drift) * 0.04
  return wall + drift
}

export function applyVolume() {
  if (!ctx) return
  piano.gain.value = store.get().settings.volume * 1.6
  clicks.gain.value = store.get().settings.clickVolume
}

/** Muss aus einer Nutzergeste heraus aufgerufen werden (iOS, Chrome) */
export async function unlock(): Promise<void> {
  const c = audioCtx()
  if (c.state !== 'running') await c.resume().catch(() => {})
  void loadSamples()
}

/** Aufnahmen des gewählten Instruments laden. Die Trompete braucht für Begleitung und Signale auch das Klavier. */
export function loadSamples(): Promise<void> {
  if (store.get().instrument === 'piano') return load('piano')
  return load('trumpet').then(() => { void load('piano') })
}
function load(voice: Instrument): Promise<void> {
  const got = buffers[voice]
  return loading[voice] ??= (async () => {
    const c = audioCtx()
    // Mittlere Lage zuerst, damit schnell etwas Brauchbares klingt
    const order = SAMPLES[voice].slice().sort((a, b) => Math.abs(a - 62) - Math.abs(b - 62))
    const next = async (): Promise<void> => {
      const m = order.shift()
      if (m === undefined) return
      try {
        const r = await fetch(`${import.meta.env.BASE_URL}${FOLDER[voice]}/${m}.mp3`)
        if (r.ok) {
          const buf = await c.decodeAudioData(await r.arrayBuffer())
          const d = buf.getChannelData(0)
          let i = 0
          while (i < d.length && Math.abs(d[i]) < 0.004) i++
          got.set(m, { buf, offset: Math.max(0, i / buf.sampleRate - 0.002) })
        }
      } catch { /* einzelne fehlende Aufnahme: Nachbarton übernimmt */ }
      return next()
    }
    await Promise.all([next(), next(), next(), next()])
    if (!got.size) delete loading[voice]
  })()
}

/** `midi` ist immer der klingende Ton */
export function playNote(midi: number, when = 0, dur = 1, vel = 0.7, voice: Instrument = 'piano') {
  const c = audioCtx()
  const t = Math.max(when || c.currentTime, c.currentTime)
  const gain = c.createGain()
  gain.connect(piano)
  let src: AudioScheduledSourceNode
  let best: number | null = null
  for (const m of buffers[voice].keys()) if (best === null || Math.abs(m - midi) < Math.abs(best - midi)) best = m
  if (best !== null) {
    const s = c.createBufferSource()
    const { buf, offset } = buffers[voice].get(best)!
    s.buffer = buf
    s.playbackRate.value = 2 ** ((midi - best) / 12)
    const lp = c.createBiquadFilter()
    lp.type = 'lowpass'
    // Die Trompete ist gleichmäßig laut aufgenommen, dort soll leiser nicht dumpfer heißen
    lp.frequency.value = voice === 'trumpet' ? 15000 : 1400 + 14000 * vel * vel
    s.connect(lp).connect(gain)
    s.start(t, offset)
    src = s
  } else {
    // Ersatzklang, solange die Aufnahmen laden
    const o = c.createOscillator()
    o.type = 'triangle'
    o.frequency.value = 440 * 2 ** ((midi - 69) / 12)
    o.connect(gain)
    o.start(t)
    src = o
  }
  const rel = voice === 'trumpet' ? 0.09 : midi > 88 ? 0.5 : 0.16
  gain.gain.setValueAtTime(vel, t)
  if (best === null) gain.gain.setTargetAtTime(vel * 0.2, t, 0.5)
  gain.gain.setTargetAtTime(0, t + dur, rel / 2.5)
  const end = t + dur + rel * 2
  src.stop(end)
  const p = { src, gain, end }
  active.add(p)
  src.onended = () => { active.delete(p); gain.disconnect() }
  soundingUntil = Math.max(soundingUntil, end)
}

export function playChord(midis: number[], when = 0, dur = 1.5, vel = 0.6) {
  for (const m of midis) playNote(m, when, dur, vel)
}

/** Kurzer, hoher Klick: liegt über dem Bereich, den die Tonerkennung auswertet */
export function click(when: number, strong: boolean) {
  const c = audioCtx()
  const t = Math.max(when, c.currentTime)
  const o = c.createOscillator()
  const g = c.createGain()
  o.frequency.value = strong ? 7600 : 6100
  o.type = 'sine'
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(strong ? 1 : 0.6, t + 0.001)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045)
  o.connect(g).connect(clicks)
  o.start(t)
  o.stop(t + 0.06)
}

export function drum(kind: 'kick' | 'hat' | 'snare', when: number, vel = 0.5) {
  const c = audioCtx()
  const t = Math.max(when, c.currentTime)
  const g = c.createGain()
  g.connect(master)
  if (kind === 'kick') {
    const o = c.createOscillator()
    o.frequency.setValueAtTime(130, t)
    o.frequency.exponentialRampToValueAtTime(45, t + 0.1)
    g.gain.setValueAtTime(vel, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22)
    o.connect(g)
    o.start(t)
    o.stop(t + 0.25)
    return
  }
  const len = kind === 'hat' ? 0.05 : 0.14
  const b = c.createBuffer(1, Math.floor(c.sampleRate * len), c.sampleRate)
  const d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const s = c.createBufferSource()
  s.buffer = b
  const f = c.createBiquadFilter()
  f.type = kind === 'hat' ? 'highpass' : 'bandpass'
  f.frequency.value = kind === 'hat' ? 8000 : 1900
  g.gain.setValueAtTime(vel * (kind === 'hat' ? 0.35 : 0.7), t)
  g.gain.exponentialRampToValueAtTime(0.001, t + len)
  s.connect(f).connect(g)
  s.start(t)
}

export function stopAll() {
  if (!ctx) return
  const t = ctx.currentTime
  for (const p of active) {
    p.gain.gain.cancelScheduledValues(t)
    p.gain.gain.setTargetAtTime(0, t, 0.03)
    try { p.src.stop(t + 0.15) } catch { /* schon beendet */ }
  }
  soundingUntil = t + 0.15
}

/** Freundliches Signal für „geschafft“ */
export function chime(kind: 'ok' | 'win' = 'ok') {
  if (!store.get().settings.effects) return
  const c = audioCtx()
  const notes = kind === 'win' ? [72, 76, 79, 84] : [79, 84]
  notes.forEach((m, i) => playNote(m, c.currentTime + 0.02 + i * 0.09, 0.5, 0.4))
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') markStale()
    else if (ctx && ctx.state !== 'running') void ctx.resume().catch(() => {})
  })
}
