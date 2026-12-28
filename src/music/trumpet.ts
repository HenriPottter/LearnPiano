/**
 * B-Trompete: Was in den Noten steht, klingt einen Ganzton tiefer.
 * Nur diese Datei kennt den Versatz und die Griffe. Notierte und klingende Töne sind Midi-Nummern.
 */
export const OFFSET = -2

export const written = (sounding: number) => sounding - OFFSET
export const sounding = (written: number) => written + OFFSET

/** Gedrückte Ventile in aufsteigender Reihenfolge, leer = keines */
export type Grip = '' | '1' | '2' | '3' | '12' | '13' | '23' | '123'

/** Griffe der notierten Töne von fis bis c''' */
const GRIPS: Record<number, Grip> = {
  54: '123', 55: '13', 56: '23', 57: '12', 58: '1', 59: '2', 60: '', 61: '123', 62: '13', 63: '23', 64: '12', 65: '1', 66: '2',
  67: '', 68: '23', 69: '12', 70: '1', 71: '2', 72: '', 73: '12', 74: '1', 75: '2', 76: '', 77: '1', 78: '2', 79: '', 80: '23', 81: '12', 82: '1', 83: '2', 84: '',
}
export const LOWEST = 54
export const HIGHEST = 84
/** Griff eines notierten Tons; außerhalb des Umfangs gibt es keinen */
export const gripOf = (written: number): Grip | undefined => GRIPS[written]

const list = (g: Grip) => (g.length === 3 ? '1, 2 und 3' : g.split('').join(' und '))
/** „mit 1 und 3“, „ohne Ventil“ */
export const withGrip = (g: Grip) => (g ? `mit ${list(g)}` : 'ohne Ventil')
/** Als Aufforderung: „Ventile 1 und 3 drücken.“ */
export const pressGrip = (g: Grip) => `${valvesOf(g)} drücken.`

/** „Ventil 1“, „Ventile 1 und 3“ */
export const valvesOf = (g: Grip) => (g ? `${g.length > 1 ? 'Ventile' : 'Ventil'} ${list(g)}` : 'Kein Ventil')
const FINGER = { 1: 'Zeige', 2: 'Mittel', 3: 'Ring' }
/** „Zeigefinger“, „Zeige- und Ringfinger“ */
export const fingersOf = (g: Grip) => (g.length === 3 ? 'Alle drei Finger' : g ? `${g.split('').map((v) => FINGER[v as '1']).join('- und ')}finger` : 'Kein Finger')

/** Die Taste auf dem Bildschirm kippt ein Ventil */
export const toggle = (g: Grip, valve: 1 | 2 | 3): Grip =>
  (g.includes(String(valve)) ? g.replace(String(valve), '') : [...g, valve].sort().join('')) as Grip
