import { useState } from 'preact/hooks'
import { LESSONS, LIBRARY } from '../content/index.ts'
import { BADGES, levelOf, levelTitle, liveStreak } from '../state/game.ts'
import { MODES } from '../state/session.ts'
import { addDays, dayKey, useStore } from '../state/store.ts'
import { Bar, Mus, Seg, plural } from './kit.tsx'

const DOW = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']
const parse = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d) }
const long = (k: string) => parse(k).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })

/** Übungsminuten je Tag: eine Reihe, eine Farbe, Ziel als Referenzlinie */
function Minutes({ days }: { days: number }) {
  const act = useStore((s) => s.activity)
  const goal = useStore((s) => s.settings.goalMinutes)
  const [sel, setSel] = useState<string | null>(null)
  const today = dayKey()
  const data = Array.from({ length: days }, (_, i) => { const k = addDays(today, i - days + 1); return { k, v: Math.round((act[k] ?? 0) / 60) } })
  const max = Math.max(goal * 1.25, ...data.map((d) => d.v), 20)
  const step = max > 90 ? 30 : max > 45 ? 15 : 10
  const top = Math.ceil(max / step) * step
  const W = 720
  const H = 200
  const L = 34
  const R = 74
  const B = 26
  const y = (v: number) => 10 + (H - B - 10) * (1 - v / top)
  const slot = (W - L - R) / days
  const bw = Math.min(24, slot * 0.62)
  const cur = data.find((d) => d.k === sel) ?? null
  const total = data.reduce((a, b) => a + b.v, 0)
  return (
    <figure class="chart">
      <figcaption>{cur ? <><b>{plural(cur.v, 'Minute', 'Minuten')}</b> am {long(cur.k)}</> : <><b>{plural(total, 'Minute', 'Minuten')}</b> in {days} Tagen</>}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Übungsminuten der letzten ${days} Tage, insgesamt ${total}`} onPointerLeave={() => setSel(null)}>
        {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step).map((v) => <g><line class="grid" x1={L} x2={W - R} y1={y(v)} y2={y(v)} /><text class="ax" x={L - 8} y={y(v) + 4} text-anchor="end">{v}</text></g>)}
        {data.map((d, i) => {
          const x = L + slot * i + (slot - bw) / 2
          const h = y(0) - y(d.v)
          const r = Math.min(4, h)
          return (
            <g onPointerEnter={() => setSel(d.k)} onPointerDown={() => setSel(d.k)}>
              <rect class="hit" x={L + slot * i} y={0} width={slot} height={H} />
              {d.v > 0 && <path class={`col${sel === d.k ? ' on' : ''}`} d={`M${x} ${y(0)}v${-(h - r)}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}v${h - r}z`} />}
              {(days <= 14 || i % 7 === (days - 1) % 7) && <text class={`ax${d.k === today ? ' now' : ''}`} x={L + slot * i + slot / 2} y={H - 8} text-anchor="middle">{days <= 14 ? DOW[parse(d.k).getDay()] : `${parse(d.k).getDate()}.${parse(d.k).getMonth() + 1}.`}</text>}
            </g>
          )
        })}
        <line class="ref" x1={L} x2={W - R} y1={y(goal)} y2={y(goal)} /><text class="ax" x={W - R + 6} y={y(goal) + 4}>Ziel {goal} Min.</text>
      </svg>
      <details><summary>Als Tabelle</summary><table><thead><tr><th>Tag</th><th>Minuten</th></tr></thead><tbody>{data.slice().reverse().map((d) => <tr><td>{long(d.k)}</td><td class="num">{d.v}</td></tr>)}</tbody></table></details>
    </figure>
  )
}

export function ProgressPage() {
  const s = useStore((x) => x)
  const [days, setDays] = useState<'14' | '30'>('14')
  const lv = levelOf(s.xp)
  const hours = Object.values(s.activity).reduce((a, b) => a + b, 0) / 3600
  const stars = Object.values(s.pieces).filter((p) => p.stars >= 2).length
  const notes = Object.values(s.noteStats)
  const sure = notes.filter((n) => n.streak >= 3).length
  return (
    <div class="page">
      <header class="page-head"><div><h1>Fortschritt</h1><p class="muted">Level {lv.level}: {levelTitle(lv.level)}</p></div></header>
      <div class="stats wide">
        <div><b>{plural(liveStreak(s.streak), 'Tag', 'Tage')}</b><span>Serie, Rekord {s.streak.best}</span></div>
        <div><b>{hours < 10 ? hours.toLocaleString('de-DE', { maximumFractionDigits: 1 }) : Math.round(hours)} Std.</b><span>Übungszeit gesamt</span></div>
        <div><b>{LESSONS.filter((l) => s.lessons[l.id]).length}/{LESSONS.length}</b><span>Lektionen</span></div>
        <div><b>{stars}/{LIBRARY.length}</b><span>Stücke mit 2+ Sternen</span></div>
        <div><b>{sure}</b><span>sicher gelesene Noten</span></div>
      </div>
      <section class="panel"><div class="row between wrap"><h2>Übungszeit</h2><Seg label="Zeitraum" value={days} onChange={setDays} options={[['14', '14 Tage'], ['30', '30 Tage']]} /></div><Minutes days={+days} /></section>
      <section><h2 class="sub">Abzeichen <span class="muted num">{Object.keys(s.badges).length}/{BADGES.length}</span></h2>
        <div class="badges">{BADGES.map((b) => <div class={`badge${s.badges[b.id] ? ' got' : ''}`}><span class="medal"><Mus>{b.icon}</Mus></span><b>{b.name}</b><small>{b.text}</small></div>)}</div></section>
      {s.sessions.length > 0 && <section><h2 class="sub">Letzte Einheiten</h2>
        <ul class="hist">{s.sessions.slice(-8).reverse().map((x) => <li><span>{new Date(x.at).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })}</span><b>{MODES[x.mode].name}</b><span class="num">{Math.max(1, Math.round(x.seconds / 60))} Min.</span><span class="num muted">+{x.xp}</span></li>)}</ul></section>}
      <Bar v={lv.into} max={lv.need} label="Fortschritt zum nächsten Level" /><p class="muted small">Noch {lv.need - lv.into} Punkte bis Level {lv.level + 1}</p>
    </div>
  )
}
