import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/** Verhält sich wie Safari auf dem Tablet: Bei reiner Wiedergabe wird das Mikrofon ohne Nachfrage abgelehnt */
class Track extends EventTarget {
  live = true
  readyState = 'live'
  muted = false
  label: string
  constructor(label = '') { super(); this.label = label }
  stop() { this.live = false }
}
const fail = (name: string) => Object.assign(new Error(name), { name })
const IPAD = { deviceId: 'i1', label: 'iPad-Mikrofon' }
const PODS = { deviceId: 'a1', label: 'AirPods Pro von Kim' }
let asks = 0
let refuse: string | null = null
let tracks: Track[] = []
let hold: Promise<void> | null = null
let session: { type: string } | undefined
/** Angeschlossene Mikrofone; das erste gibt das Gerät von sich aus heraus */
let plugged: { deviceId: string; label: string }[]
let media: EventTarget
let signal: number
/** Klangkanäle der App, wie viele geschlossen sind und bei welchen die Uhr steht */
let contexts: object[]
let closed: number
let frozen: Set<object>
let doc: EventTarget & { visibilityState: string }

async function load() {
  vi.resetModules()
  return import('../src/audio/mic.ts')
}
const flush = async () => { for (let i = 0; i < 40; i++) await Promise.resolve() }

beforeEach(() => {
  vi.useFakeTimers()
  asks = 0; refuse = null; tracks = []; hold = null; plugged = [IPAD]; signal = 0.01; contexts = []; closed = 0; frozen = new Set()
  session = { type: 'auto' }
  doc = Object.assign(new EventTarget(), { visibilityState: 'visible' })
  const node = () => ({ connect: (x: unknown) => x, disconnect() {}, gain: { value: 1 }, threshold: { value: 0 }, ratio: { value: 0 }, getFloatTimeDomainData(b: Float32Array) { b.fill(signal) } })
  vi.stubGlobal('window', globalThis)
  vi.stubGlobal('addEventListener', () => {})
  vi.stubGlobal('document', doc)
  vi.stubGlobal('AudioContext', class { state = 'running'; sampleRate = 48000; get currentTime() { return frozen.has(this) ? 1 : Date.now() / 1000 } destination = {}; resume = async () => {}; close = async () => { closed++ }; constructor() { contexts.push(this) } createGain = node; createDynamicsCompressor = node; createAnalyser = node; createMediaStreamSource = node })
  vi.stubGlobal('navigator', {
    get audioSession() { return session },
    mediaDevices: media = Object.assign(new EventTarget(), {
      enumerateDevices: async () => plugged.map((d) => ({ ...d, kind: 'audioinput' })),
      getUserMedia: async (want: { audio: { deviceId?: { exact: string } } }) => {
        if (session && !['auto', 'play-and-record'].includes(session.type)) throw fail('InvalidStateError')
        asks++
        if (hold) await hold
        if (refuse) throw fail(refuse)
        const id = want.audio.deviceId?.exact
        const got = id ? plugged.find((d) => d.deviceId === id) : plugged[0]
        if (!got) throw fail('OverconstrainedError')
        const t = new Track(got.label)
        tracks.push(t)
        return { getTracks: () => [t], getAudioTracks: () => [t] }
      },
    }),
  })
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('Mikrofon', () => {
  it('kommt nach einer langen Pause ohne Mikrofon wieder', async () => {
    const m = await load()
    const free = m.acquireMic()
    await flush()
    expect(m.micState()).toBe('on')
    free()
    vi.advanceTimersByTime(46_000) // lange Gehörübung
    expect(m.micState()).toBe('off')
    expect(session!.type).toBe('playback')
    expect(tracks[0].live).toBe(false)
    m.acquireMic()
    await flush()
    expect(m.micState()).toBe('on')
    expect(session!.type).toBe('play-and-record')
  })
  it('kommt nach dem Wechsel in eine andere App wieder', async () => {
    const m = await load()
    m.acquireMic()
    await flush()
    doc.visibilityState = 'hidden'; doc.dispatchEvent(new Event('visibilitychange'))
    expect(m.micState()).toBe('off')
    doc.visibilityState = 'visible'; doc.dispatchEvent(new Event('visibilitychange'))
    await flush()
    expect(m.micState()).toBe('on')
  })
  it('nimmt nach dem Hintergrund einen neuen Klangkanal', async () => {
    const m = await load()
    m.acquireMic()
    await flush()
    doc.visibilityState = 'hidden'; doc.dispatchEvent(new Event('visibilitychange'))
    doc.visibilityState = 'visible'; doc.dispatchEvent(new Event('visibilitychange'))
    await flush()
    expect([m.micState(), contexts.length, closed]).toEqual(['on', 2, 1])
  })
  it('fragt neu an, wenn eine Anfrage beim Verlassen der App hängen blieb', async () => {
    const m = await load()
    hold = new Promise(() => {})
    m.acquireMic()
    await flush()
    expect(m.micState()).toBe('starting')
    doc.visibilityState = 'hidden'; doc.dispatchEvent(new Event('visibilitychange'))
    hold = null
    doc.visibilityState = 'visible'; doc.dispatchEvent(new Event('visibilitychange'))
    await flush()
    expect([m.micState(), asks]).toEqual(['on', 2])
  })
  it('holt sich bei stehender Uhr einen neuen Klangkanal', async () => {
    const m = await load()
    m.acquireMic(); m.onFrame(() => {})
    await flush()
    vi.advanceTimersByTime(1000)
    frozen.add(contexts[0])
    vi.advanceTimersByTime(3500); await flush()
    expect([m.micState(), contexts.length]).toEqual(['on', 2])
    vi.advanceTimersByTime(20_000); await flush()
    expect(contexts).toHaveLength(2)
  })
  it('meldet ein stummes Mikrofon nach einem Versuch, Stille nach echtem Signal aber nicht', async () => {
    const m = await load()
    signal = 0
    m.acquireMic(); m.onFrame(() => {})
    await flush()
    vi.advanceTimersByTime(3500); await flush()
    expect([m.micState(), asks]).toEqual(['on', 2])
    vi.advanceTimersByTime(3500); await flush()
    expect([m.micState(), asks]).toEqual(['lost', 2])
    signal = 0.01
    doc.dispatchEvent(new Event('click')); await flush()
    vi.advanceTimersByTime(1000)
    signal = 0
    vi.advanceTimersByTime(20_000); await flush()
    expect([m.micState(), asks]).toEqual(['on', 3])
  })
  it('fragt nach einer Ablehnung auf Wunsch erneut', async () => {
    const m = await load()
    refuse = 'NotAllowedError'
    m.acquireMic()
    await flush()
    expect(m.micState()).toBe('denied')
    refuse = null
    m.acquireMic() // ein neuer Bildschirm allein fragt nicht noch einmal
    await flush()
    expect([m.micState(), asks]).toEqual(['denied', 1])
    expect(await m.retryMic()).toBe(true)
    expect([m.micState(), asks]).toEqual(['on', 2])
  })
  it('unterscheidet eine Störung von einer Ablehnung und versucht es beim nächsten Fingertipp', async () => {
    const m = await load()
    refuse = 'NotReadableError'
    m.acquireMic()
    await flush()
    expect(m.micState()).toBe('lost')
    refuse = null
    doc.dispatchEvent(new Event('click'))
    await flush()
    expect(m.micState()).toBe('on')
  })
  it('holt das Mikrofon zurück, wenn das Gerät es wegnimmt, aber nicht in einer Schleife', async () => {
    const m = await load()
    m.acquireMic()
    await flush()
    vi.advanceTimersByTime(20_000)
    tracks[0].dispatchEvent(new Event('ended'))
    await flush()
    expect(m.micState()).toBe('on')
    tracks[1].dispatchEvent(new Event('ended')) // sofort wieder weg
    await flush()
    expect(m.micState()).toBe('lost')
    expect(tracks).toHaveLength(2)
  })
  it('ein Stumm des Geräts zählt erst nach ein paar Sekunden als verloren', async () => {
    const m = await load()
    m.acquireMic()
    await flush()
    vi.advanceTimersByTime(20_000)
    tracks[0].muted = true; tracks[0].dispatchEvent(new Event('mute'))
    vi.advanceTimersByTime(1000); tracks[0].muted = false
    vi.advanceTimersByTime(3000); await flush()
    expect(tracks).toHaveLength(1)
    tracks[0].muted = true; tracks[0].dispatchEvent(new Event('mute'))
    vi.advanceTimersByTime(3000); await flush()
    expect([m.micState(), tracks.length, tracks[0].live]).toEqual(['on', 2, false])
  })
  it('nimmt mit AirPods das eingebaute Mikrofon und lässt das andere los', async () => {
    plugged = [PODS, IPAD]
    const m = await load()
    m.acquireMic()
    await flush()
    expect(m.micInfo()).toEqual({ name: IPAD.label, kind: 'builtin' })
    expect(tracks.map((t) => [t.label, t.live])).toEqual([[PODS.label, false], [IPAD.label, true]])
    // Beim nächsten Mal ohne Umweg
    m.stopMic()
    await m.startMic()
    expect(tracks.map((t) => t.label)).toEqual([PODS.label, IPAD.label, IPAD.label])
  })
  it('schaltet um, wenn die AirPods mitten in der Übung dazukommen, und bleibt danach ruhig', async () => {
    const m = await load()
    m.acquireMic()
    await flush()
    expect(tracks).toHaveLength(1)
    const plug = async (list: typeof plugged) => { plugged = list; media.dispatchEvent(new Event('devicechange')); vi.advanceTimersByTime(900); await flush() }
    const states: string[] = []
    m.onMicState((s) => states.push(s))
    await plug([PODS, IPAD])
    expect(states).toEqual(['on']) // kein Aus dazwischen, sonst begänne die Übung von vorn
    expect([m.micState(), m.micInfo()?.name, tracks.filter((t) => t.live).length]).toEqual(['on', IPAD.label, 1])
    const n = tracks.length
    await plug([PODS, IPAD]) // dieselbe Meldung noch einmal
    await plug([IPAD]) // abgesetzt: Das eingebaute hört schon zu
    expect(tracks).toHaveLength(n)
    expect(m.micState()).toBe('on')
  })
  it('nimmt auf Wunsch das Mikrofon, das das Gerät vorgibt', async () => {
    plugged = [PODS, IPAD]
    const m = await load()
    m.acquireMic()
    await flush()
    m.chooseMic('system')
    await flush()
    expect([m.micState(), m.micInfo()]).toEqual(['on', { name: PODS.label, kind: 'headset' }])
    m.chooseMic('builtin')
    await flush()
    expect(m.micInfo()?.kind).toBe('builtin')
    expect(tracks.filter((t) => t.live)).toHaveLength(1)
  })
  it('lässt sich auch während eines Wechsels ausschalten', async () => {
    plugged = [PODS, IPAD]
    const m = await load()
    m.switchMic(true)
    await flush()
    const states: string[] = []
    m.onMicState((s) => states.push(s))
    let open = () => {}
    hold = new Promise((r) => { open = r })
    m.chooseMic('system')
    await flush()
    m.switchMic(false)
    open()
    await flush()
    expect([m.micState(), states, tracks.some((t) => t.live)]).toEqual(['off', ['off'], false])
  })
  it('merkt, wenn das Mikrofon schon während der Auswahl wieder weg ist', async () => {
    const m = await load()
    navigator.mediaDevices.enumerateDevices = async () => { tracks[0].readyState = 'ended'; return [] }
    expect(await m.retryMic()).toBe(false)
    m.acquireMic()
    expect(m.micState()).not.toBe('on')
  })
  it('meldet, wenn der Wechsel scheitert', async () => {
    plugged = [PODS, IPAD]
    const m = await load()
    m.acquireMic()
    await flush()
    refuse = 'NotAllowedError'
    const states: string[] = []
    m.onMicState((s) => states.push(s))
    m.chooseMic('system')
    await flush()
    expect(states).toEqual(['denied'])
  })
  it('weicht aus, wenn das eingebaute Mikrofon mit Headset stumm bleibt', async () => {
    plugged = [PODS, IPAD]
    const m = await load()
    m.acquireMic()
    m.onFrame(() => {})
    await flush()
    vi.advanceTimersByTime(5000); await flush()
    expect(m.micInfo()?.kind).toBe('builtin') // Rauschen genügt
    signal = 0
    vi.advanceTimersByTime(3200); await flush()
    expect([m.micState(), m.micInfo()?.kind]).toEqual(['on', 'headset'])
    const n = tracks.length
    vi.advanceTimersByTime(20_000); await flush()
    expect(tracks).toHaveLength(n) // kein Hin und Her
  })
  it('kommt ohne das festgelegte Mikrofon aus, wenn es nicht mehr da ist', async () => {
    plugged = [PODS, IPAD]
    const m = await load()
    m.acquireMic()
    await flush()
    m.stopMic()
    plugged = [{ deviceId: 'i2', label: IPAD.label }]
    expect(await m.startMic()).toBe(true)
    expect(m.micInfo()?.kind).toBe('builtin')
  })
  it('lässt nach dem Ausschalten während der Nachfrage nichts offen', async () => {
    const m = await load()
    let open = () => {}
    hold = new Promise((r) => { open = r })
    m.switchMic(true)
    await flush()
    expect(m.micState()).toBe('starting')
    m.switchMic(false)
    open()
    await flush()
    expect([m.micState(), tracks.map((t) => t.live)]).toEqual(['off', [false]])
  })
})
