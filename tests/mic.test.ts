import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/** Verhält sich wie Safari auf dem Tablet: Bei reiner Wiedergabe wird das Mikrofon ohne Nachfrage abgelehnt */
class Track extends EventTarget {
  live = true
  muted = false
  stop() { this.live = false }
}
const fail = (name: string) => Object.assign(new Error(name), { name })
let asks = 0
let refuse: string | null = null
let tracks: Track[] = []
let hold: Promise<void> | null = null
let session: { type: string } | undefined
let doc: EventTarget & { visibilityState: string }

async function load() {
  vi.resetModules()
  return import('../src/audio/mic.ts')
}
const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve() }

beforeEach(() => {
  vi.useFakeTimers()
  asks = 0; refuse = null; tracks = []; hold = null
  session = { type: 'auto' }
  doc = Object.assign(new EventTarget(), { visibilityState: 'visible' })
  const node = () => ({ connect: (x: unknown) => x, disconnect() {}, gain: { value: 1 }, threshold: { value: 0 }, ratio: { value: 0 }, getFloatTimeDomainData() {} })
  vi.stubGlobal('window', globalThis)
  vi.stubGlobal('addEventListener', () => {})
  vi.stubGlobal('document', doc)
  vi.stubGlobal('AudioContext', class { state = 'running'; sampleRate = 48000; currentTime = 0; destination = {}; resume = async () => {}; createGain = node; createDynamicsCompressor = node; createAnalyser = node; createMediaStreamSource = node })
  vi.stubGlobal('navigator', {
    get audioSession() { return session },
    mediaDevices: {
      getUserMedia: async () => {
        if (session && !['auto', 'play-and-record'].includes(session.type)) throw fail('InvalidStateError')
        asks++
        if (hold) await hold
        if (refuse) throw fail(refuse)
        const t = new Track()
        tracks.push(t)
        return { getTracks: () => [t], getAudioTracks: () => [t] }
      },
    },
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
