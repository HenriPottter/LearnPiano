import { describe, expect, it } from 'vitest'
import { betterMic, micKind, micSpeaks } from '../src/audio/device.ts'

const dev = (...labels: string[]) => labels.map((label, i) => ({ deviceId: `d${i}`, kind: 'audioinput' as const, label }))
const pick = (now: string, ...labels: string[]) => betterMic(now, dev(...labels))?.label ?? null

describe('Mikrofonwahl', () => {
  it('erkennt die Art am Namen', () => {
    for (const l of ['iPad Microphone', 'iPad-Mikrofon', 'iPhone Mikrofon', 'MacBook Pro-Mikrofon (integriert)', 'Speakerphone', 'Headset earpiece', 'Internal Microphone']) expect(micKind(l), l).toBe('builtin')
    for (const l of ['AirPods Pro', 'AirPods von Kims iPad', 'Headset Microphone', 'EarPods', 'Bluetooth headset', 'Galaxy Buds2', 'Default - Headset (AirPods Hands-Free)', 'Kopfhörer']) expect(micKind(l), l).toBe('headset')
    for (const l of ['Yeti Stereo Microphone (046d:0ab7)', 'USB Audio Device', 'Kims Hörer', '']) expect(micKind(l), l).toBe('other')
  })
  it('nimmt mit Headset das eingebaute', () => {
    expect(pick('AirPods Pro', 'iPad-Mikrofon', 'AirPods Pro')).toBe('iPad-Mikrofon')
    expect(pick('iPad-Mikrofon', 'iPad-Mikrofon', 'AirPods Pro')).toBe('iPad-Mikrofon')
    expect(pick('Kims Hörer', 'iPad Microphone', 'Kims Hörer')).toBe('iPad Microphone')
    expect(pick('Default', 'Default', 'Speakerphone', 'Bluetooth headset')).toBe('Speakerphone')
    expect(pick('AirPods', 'iPhone Mikrofon', 'MacBook Air-Mikrofon', 'AirPods')).toBe('MacBook Air-Mikrofon')
  })
  it('lässt sonst alles, wie es ist', () => {
    expect(pick('iPad-Mikrofon', 'iPad-Mikrofon')).toBeNull()
    expect(pick('Default', 'Default', 'Speakerphone', 'Headset earpiece')).toBeNull()
    expect(pick('USB Audio Device', 'iPad-Mikrofon', 'USB Audio Device')).toBeNull()
    expect(pick('Yeti', 'MacBook Air-Mikrofon', 'Yeti')).toBeNull()
    expect(pick('AirPods Pro', 'AirPods Pro')).toBeNull()
    expect(pick('', '', '')).toBeNull()
  })
  it('sagt, wer zuhört', () => {
    const say = (name: string) => micSpeaks({ name, kind: micKind(name) })
    expect(['iPad-Mikrofon', 'AirPods Pro von Kim', 'Bluetooth headset', 'Speakerphone', 'USB Audio Device'].map(say)).toEqual(['iPad hört zu', 'AirPods hören zu', 'Headset hört zu', 'Gerät hört zu', 'Hört zu'])
  })
})
