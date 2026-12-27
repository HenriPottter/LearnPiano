import { useEffect, useRef, useState } from 'preact/hooks'
import { chime } from '../../audio/engine.ts'
import { onFrame } from '../../audio/mic.ts'
import type { DynCfg } from '../../content/index.ts'
import { midiName } from '../../music/pitch.ts'
import { hear } from '../../state/session.ts'
import { useStore } from '../../state/store.ts'
import { touch } from '../../state/timer.ts'
import { Bar, Foot, Icon, useMic, useWakeLock } from '../kit.tsx'
import { Keys } from '../keys.tsx'
import { MicChip } from '../practice.tsx'
import { Saite } from '../saite.tsx'
import { type DrillProps, Finished } from './shared.tsx'

const TOUCH = { p: { name: 'leise', sign: 'p' }, mf: { name: 'mittel', sign: 'mf' }, f: { name: 'laut', sign: 'f' }, swell: { name: 'immer lauter', sign: 'p – f' } }
type Touch = keyof typeof TOUCH
const PHASES: Record<DynCfg['mode'], Touch[]> = { contrast: ['p', 'f'], levels: ['p', 'mf', 'f'], swell: ['swell'] }
const TONES = 5
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / (a.length || 1)
/** Lautstärken einer Runde in Dezibel zu Punkten: 10 dB Abstand gelten als deutlich */
export function touchScore(mode: DynCfg['mode'], rec: number[][]): number {
  const lim = (x: number) => Math.max(0, Math.min(1, x))
  if (mode === 'swell') {
    const a = rec[0] ?? []
    const up = a.slice(1).filter((x, i) => x > a[i] - 0.5).length / Math.max(1, a.length - 1)
    return Math.round(100 * (0.6 * lim((mean(a.slice(-2)) - mean(a.slice(0, 2))) / 8) + 0.4 * up))
  }
  const m = rec.map(mean)
  if (mode === 'contrast') return Math.round(100 * lim((m[1] - m[0]) / 10))
  return Math.round(50 * (lim((m[1] - m[0]) / 4) + lim((m[2] - m[1]) / 4)))
}

/** Laut und leise: Jeder gespielte Ton ist eine Saite, die so weit ausschlägt, wie er laut war */
export function DynamicsDrill({ cfg, onDone, doneLabel, exam }: DrillProps<DynCfg>) {
  const sys = useStore((s) => s.settings.names)
  const mic = useMic()
  const heard = mic === 'on'
  const phases = PHASES[cfg.mode]
  // Ohne Mikrofon urteilst du selbst, dafür genügt eine Runde
  const total = heard ? cfg.rounds ?? 3 : 1
  const [n, setN] = useState(0)
  const [rec, setRec] = useState<number[][]>([[]])
  const [res, setRes] = useState<number | null>(null)
  const scores = useRef<number[]>([])
  const peak = useRef<{ t: number; v: number; midi: number } | null>(null)
  const at = useRef({ rec, res })
  at.current = { rec, res }
  useWakeLock()
  const put = (v: number, midi: number) => {
    const { rec: r, res: x } = at.current
    if (x !== null) return
    hear(midi, 'R')
    const next = r.map((a, i) => (i === r.length - 1 ? [...a, v] : a))
    if (next[next.length - 1].length < TONES) { setRec(next); return }
    if (next.length < phases.length) { setRec([...next, []]); return }
    setRec(next)
    const pts = touchScore(cfg.mode, next)
    scores.current[n] = pts
    setRes(pts)
    if (pts >= 80) chime()
  }
  useEffect(() => {
    if (!heard) return
    // Der lauteste Augenblick kurz nach dem Anschlag zählt
    return onFrame((f) => {
      const p = peak.current
      if (p) { p.v = Math.max(p.v, f.level); if (f.time - p.t > 0.18) { peak.current = null; put(p.v, p.midi) } }
      const o = f.onsets.filter((x) => x.strength > 0.3).sort((a, b) => b.strength - a.strength)[0]
      if (o && !peak.current) { touch(); peak.current = { t: o.time, v: f.level, midi: o.midi } }
    })
  }, [heard, n])
  const avg = mean(scores.current)
  if (n >= total) return <Finished score={avg} title={`${Math.round(avg)} ${exam ? 'von 100 Punkten' : '% Ausdruck'}`} text={avg >= 80 ? 'Der Unterschied ist deutlich zu hören.' : 'Übertreib beim nächsten Mal. Was sich zu viel anfühlt, klingt meist genau richtig.'} onAgain={exam ? undefined : () => { scores.current = []; setN(0); setRec([[]]); setRes(null) }} onDone={() => onDone(avg)} label={doneLabel} />
  const cur = phases[Math.min(rec.length, phases.length) - 1]
  const wide = (v: number) => Math.max(0.12, Math.min(1, (v + 52) / 38))
  const rate = (v: number) => { scores.current = [v]; for (let m = 60; m < 68; m += 2) hear(m, 'R'); setN(1) }
  return (
    <div class="drill">
      <div class="drill-top"><MicChip state={mic} />{total > 1 && <><Bar v={n} max={total} label="Fortschritt" /><span class="num">{n + 1}/{total}</span></>}</div>
      <div class="touch" role="img" aria-label={phases.map((p) => TOUCH[p].name).join(', dann ')}>
        {phases.map((p, i) => (
          <div class={`t-${p}${heard && res === null && i === rec.length - 1 ? ' on' : ''}`}>
            <span class="strings">{Array.from({ length: TONES }, (_, k) => {
              const v = rec[i]?.[k]
              return v === undefined ? <Saite up w={heard && res === null && i === rec.length - 1 && k === (rec[i]?.length ?? 0) ? 1 : 0} /> : <Saite up live style={{ width: `${Math.round(wide(v) * 34)}px` }} />
            })}</span>
            <b>{TOUCH[p].name}</b>
          </div>
        ))}
      </div>
      <p class="feedback" role="status">{!heard ? `Spiel C bis G ${phases.map((p) => TOUCH[p].name).join(', dann ')}. Wie deutlich war der Unterschied?` : res !== null ? `${res} von 100. ${res >= 80 ? 'Das hört jeder.' : res >= 50 ? 'Der Unterschied ist da, er darf größer sein.' : 'Kaum ein Unterschied. Lass beim Leisen nur das Gewicht der Finger sinken.'}` : `Spiel C bis G ${TOUCH[cur].name}, einen Ton nach dem anderen.`}</p>
      <Foot>
        {!heard && ([[45, 'Kaum'], [75, 'Etwas'], [100, 'Deutlich']] as [number, string][]).map(([v, t]) => <button type="button" class="btn" onClick={() => rate(v)}>{t}</button>)}
        {heard && res !== null && <button type="button" class="btn primary" onClick={() => { setRes(null); setRec([[]]); setN(n + 1) }}>{n + 1 < total ? 'Nächste Runde' : 'Weiter'}<Icon n="next" s={20} /></button>}
      </Foot>
      <Keys from={60} to={76} sound={false} cNames={false} marks={new Map([60, 62, 64, 65, 67].map((m, i) => [m, { cls: 'rh', label: heard && res === null && i !== (rec[rec.length - 1].length % TONES) ? undefined : midiName(m, sys) }]))} />
    </div>
  )
}
