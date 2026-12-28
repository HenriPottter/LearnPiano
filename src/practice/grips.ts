import type { GripsCfg } from '../content/types.ts'
import { gripOf, type Grip } from '../music/trumpet.ts'
import { needOf } from '../state/game.ts'
import type { NoteStats } from '../state/model.ts'

/** Eine Frage im Griff-Trainer: nach einem notierten Ton oder nach Ventilen */
export interface GripAsk {
  grip: Grip
  note?: number
  /** Bei Ventilen: Finger nennen statt der Nummern */
  finger?: boolean
  /** Erstes Mal: Der Griff steht dabei und zählt noch nicht */
  learn?: boolean
}

/** Alles, wonach gefragt werden kann */
const pool = (cfg: GripsCfg): GripAsk[] => ('notes' in cfg ? cfg.notes.map((note) => ({ note, grip: gripOf(note)! })) : cfg.valves.map((grip) => ({ grip })))
const same = (a: GripAsk | undefined, b: GripAsk) => a?.note === b.note && a?.grip === b.grip

/** Die nächste Frage: nie zweimal dieselbe hintereinander, Unsicheres öfter */
export function nextGrip(cfg: GripsCfg, stats: NoteStats, last?: GripAsk, rnd = Math.random): GripAsk {
  const all = pool(cfg)
  const list = all.filter((x) => !same(last, x)).map((x) => ({ x, w: x.note === undefined ? 1 : needOf(stats[x.note]) }))
  let r = rnd() * list.reduce((a, b) => a + b.w, 0)
  const x = (list.find((p) => (r -= p.w) <= 0) ?? list[0])?.x ?? all[0]
  return x.note === undefined ? { ...x, finger: rnd() < 0.5 } : x
}

/** Fragen einer Übung. Mit `learn` kommt vorher einmal mit Hilfe, was neu ist oder zuletzt nicht saß. */
export function gripRound(cfg: GripsCfg, stats: NoteStats, learn: boolean, rnd = Math.random): GripAsk[] {
  const out: GripAsk[] = learn ? pool(cfg).filter((x) => x.note === undefined || !stats[x.note]?.streak).map((x) => ({ ...x, learn: true, ...(x.note === undefined ? { finger: true } : {}) })) : []
  for (let i = 0; i < cfg.count; i++) out.push(nextGrip(cfg, stats, out.at(-1), rnd))
  return out
}
