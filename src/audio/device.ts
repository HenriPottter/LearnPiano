/** Welche Art Mikrofon gerade zuhört. Browser verraten nur den Namen, und den erst nach der Freigabe. */
export type MicKind = 'builtin' | 'headset' | 'other'
export interface MicInfo { name: string; kind: MicKind }
type Device = Pick<MediaDeviceInfo, 'deviceId' | 'kind' | 'label'>

const HEADSET = /air ?pod|ear ?pod|head ?(set|phone)|kopfh|hands-?free|bluetooth|\bbuds|\bbeats/i
const CABLE = /usb|\([0-9a-f]{4}:[0-9a-f]{4}\)/i
/** Eindeutig fest verbaut */
const FIXED = /built-?in|integriert|eingebaut|\bintern|macbook|imac|speakerphone|freisprech/i
const TABLET = /ipad|iphone|tablet/i

/** Android nennt keine Einzelheiten, wenn das voreingestellte Mikrofon zuhört */
const PRESET = /^(default|standard)$/i

export function micKind(label: string): MicKind {
  // Die Hörmuschel des Handys heißt auf Android „Headset earpiece“
  if (/earpiece/i.test(label)) return 'builtin'
  if (HEADSET.test(label)) return 'headset'
  if (CABLE.test(label)) return 'other'
  return FIXED.test(label) || TABLET.test(label) ? 'builtin' : 'other'
}

/** Das eingebaute Mikrofon, falls es statt des gerade benutzten zuhören sollte, sonst null */
export function betterMic(label: string, devices: Device[]): Device | null {
  const list = devices.filter((d) => d.kind === 'audioinput' && d.deviceId)
  const own = list.filter((d) => micKind(d.label) === 'builtin')
  const best = own.find((d) => FIXED.test(d.label)) ?? own[0]
  if (!best) return null
  const kind = micKind(label)
  if (kind === 'headset') return best
  // Mit verbundenem Headset ausdrücklich festlegen, sonst schaltet iOS von selbst um
  if (kind === 'builtin' || PRESET.test(label)) return list.some((d) => micKind(d.label) === 'headset') ? best : null
  // Umbenannte AirPods tragen einen beliebigen Namen. Ein Mikrofon am Kabel wurde bewusst angeschlossen.
  return label && !CABLE.test(label) && !FIXED.test(best.label) ? best : null
}

/** Kurzform für die Anzeige beim Üben */
export function micSpeaks(info: MicInfo | null): string {
  if (!info) return 'Hört zu'
  if (info.kind === 'headset') return /air ?pod/i.test(info.name) ? 'AirPods hören zu' : 'Headset hört zu'
  if (info.kind === 'other') return 'Hört zu'
  const own = /ipad|iphone|mac/i.exec(info.name)?.[0].toLowerCase()
  return `${own === 'ipad' ? 'iPad' : own === 'iphone' ? 'iPhone' : own === 'mac' ? 'Mac' : 'Gerät'} hört zu`
}
