import { useState } from 'preact/hooks'
import { libraryOn } from '../content/index.ts'
import { FIVE } from '../content/trumpet.ts'
import { BADGES, levelOf, levelTitle, liveStreak, timeOn } from '../state/game.ts'
import { MODES } from '../state/session.ts'
import { stagesOf } from '../state/skills.ts'
import { addDays, dayKey, piecesOf, useStore, type Instrument } from '../state/store.ts'
import { Seg, plural, useWidth } from './kit.tsx'
import { Saite, Zeile, type Weight } from './saite.tsx'

const DOW = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']
const parse = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d) }
const long = (k: string) => parse(k).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })

/** Übungsminuten je Tag: oben die Saite fürs Klavier, daran das Rohr für die Trompete, zusammen die Zeit des Tages. Ziel als Referenzlinie. */
function Minutes({ days }: { days: number }) {
  const act = useStore((s) => s.activity)
  const blown = useStore((s) => s.trumpet.activity)
  const goal = useStore((s) => s.settings.goalMinutes)
  const [sel, setSel] = useState<string | null>(null)
  const today = dayKey()
  const data = Array.from({ length: days }, (_, i) => { const k = addDays(today, i - days + 1); const v = Math.round((act[k] ?? 0) / 60); return { k, v, t: Math.min(v, Math.round((blown[k] ?? 0) / 60)) } })
  const max = Math.max(goal * 1.25, ...data.map((d) => d.v), 20)
  const step = max > 90 ? 30 : max > 45 ? 15 : 10
  const top = Math.ceil(max / step) * step
  // In echten Bildpunkten gezeichnet, damit die Beschriftung auf jedem Gerät gleich groß bleibt
  const [ref, w] = useWidth<HTMLElement>()
  const W = Math.max(280, w || 1000)
  const wide = W > 620
  const H = wide ? 300 : 250
  const L = 28
  const R = wide ? 84 : 52
  const T = 30
  const y = (v: number) => T + (H - T - 26) * (v / top)
  const slot = (W - L - R) / days
  const cur = data.find((d) => d.k === sel) ?? null
  const total = data.reduce((a, b) => a + b.v, 0)
  const horns = data.reduce((a, b) => a + b.t, 0)
  // Aufgeteilt wird nur, wenn in dieser Zeit beide Instrumente dran waren
  const both = horns > 0 && horns < total
  // Feste Breite der Zahl, damit beim Antippen eines Tages nichts verrutscht
  const share = (on: Instrument, name: string, v: number) => <span><Saite w={2} als={on} />{name} <b class="num" style={{ minWidth: `${`${total}`.length}ch` }}>{v}</b></span>
  const most = data.reduce((a, b) => (b.v > a.v ? b : a))
  return (
    <figure class={`chart${wide ? '' : ' slim'}`} ref={ref}>
      <figcaption><span>{cur ? <><b>{plural(cur.v, 'Minute', 'Minuten')}</b> am {long(cur.k)}</> : <><b>{plural(total, 'Minute', 'Minuten')}</b> in {days} Tagen</>}</span>
        {both && <span class="teile">{share('piano', 'Klavier', (cur?.v ?? total) - (cur?.t ?? horns))} {share('trumpet', 'Trompete', cur?.t ?? horns)}</span>}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Übungsminuten der letzten ${days} Tage, insgesamt ${total}${both ? `, davon ${horns} an der Trompete` : ''}`} onPointerLeave={() => setSel(null)}>
        {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step).map((v) => <g><line class={v ? 'grid' : 'pinblock'} x1={L} x2={W - R} y1={y(v)} y2={y(v)} />{v > 0 && <text class="ax" x={L - 8} y={y(v) + 4} text-anchor="end">{v}</text>}</g>)}
        <line class="ref" x1={L} x2={W - R} y1={y(goal)} y2={y(goal)} /><text class="ax" x={W - R + 6} y={y(goal) + 4}>Ziel {goal}{wide ? ' Min.' : ''}</text>
        {data.map((d, i) => {
          const x = L + slot * i + slot / 2
          const now = d.k === today
          const e = y(d.v)
          // Beide Teile hängen aneinander, mit einem schmalen Spalt dazwischen
          const piano = d.v - d.t
          const gap = piano > 0 && d.t > 0 ? 1 : 0
          const s = y(piano) - gap
          const r = y(piano) + gap
          return (
            <g class={sel === d.k ? 'on' : ''} onPointerEnter={() => setSel(d.k)} onPointerDown={() => setSel(d.k)}>
              <rect class="hit" x={L + slot * i} y={0} width={slot} height={H} />
              {piano > 0 && (now
                ? <path class="bauch" d={`M${x} ${T}Q${x - 18} ${(T + s) / 2} ${x} ${s}Q${x + 18} ${(T + s) / 2} ${x} ${T}`} />
                : <><path class="kern" d={`M${x} ${T}V${s}`} /><path class="wickel" d={`M${x} ${T}V${s}`} /></>)}
              {d.t > 0 && <g class={now ? 'rohr an' : 'rohr'}>{[1, 2, 3].map((k) => <path class={`r${k}`} d={`M${x} ${r + (k > 1 ? 1 : 0)}V${e - (k > 1 ? 1 : 0)}`} />)}</g>}
              {(days <= 14 || i % 7 === (days - 1) % 7) && <text class={`ax${now ? ' now' : ''}`} x={x} y={16} text-anchor="middle">{days <= 14 ? DOW[parse(d.k).getDay()] : `${parse(d.k).getDate()}.${parse(d.k).getMonth() + 1}.`}</text>}
              {d.v > 0 && (sel === d.k || (sel === null && (now || d === most))) && <text class="val" x={x} y={e + 20} text-anchor="middle">{d.v}</text>}
            </g>
          )
        })}
      </svg>
      <details><summary>Als Tabelle</summary><table><thead><tr><th>Tag</th><th>Minuten</th>{both && <><th>Klavier</th><th>Trompete</th></>}</tr></thead><tbody>{data.slice().reverse().map((d) => <tr><td>{long(d.k)}</td><td class="num">{d.v}</td>{both && <><td class="num">{d.v - d.t}</td><td class="num">{d.t}</td></>}</tr>)}</tbody></table></details>
    </figure>
  )
}

/** Kennzahl als Saite: Die Länge ist der Anteil am nächsten Ziel */
function Wert({ v, text, share, w = 2, als }: { v: string; text: string; share: number; w?: Weight; als?: Instrument }) {
  return <li><b class="num">{v}</b><span>{text}</span><Saite w={share > 0 ? w : 0} als={als} style={share > 0 ? { width: `${Math.max(2, Math.min(1, share) * 100)}%` } : undefined} /></li>
}

export function ProgressPage() {
  const s = useStore((x) => x)
  const [days, setDays] = useState<'14' | '30'>('14')
  const lv = levelOf(s.xp)
  const on = s.instrument
  const hoursOf = (x: Record<string, number>) => Object.values(x).reduce((a, b) => a + b, 0) / 3600
  const hours = hoursOf(s.activity)
  const [piano, horn] = [hoursOf(timeOn(s, 'piano')), hoursOf(timeOn(s, 'trumpet'))]
  const span = (h: number) => (h < 1 ? `${Math.round(h * 60)} Min.` : `${h < 10 ? h.toLocaleString('de-DE', { maximumFractionDigits: 1 }) : Math.round(h)} Std.`)
  const pieces = Object.values(piecesOf(s)).filter((p) => p.stars >= 2).length
  const library = libraryOn(on).length
  const sure = on === 'trumpet' ? FIVE.filter((n) => (s.trumpet.noteStats[n]?.streak ?? 0) >= 3).length : Object.values(s.noteStats).filter((n) => n.streak >= 3).length
  const { have: stages, all } = stagesOf(s)
  const streak = liveStreak(s.streak)
  const goal = hours < 10 ? 10 : hours < 50 ? 50 : Math.ceil((hours + 1) / 100) * 100
  const got = Object.keys(s.badges).length
  return (
    <div class="page">
      <header class="page-head"><div><h1>Fortschritt</h1><p>Level {lv.level}, {levelTitle(lv.level)}. Noch {lv.need - lv.into} Punkte bis Level {lv.level + 1}.</p></div><Seg label="Zeitraum" value={days} onChange={setDays} options={[['14', '14 Tage'], ['30', '30 Tage']]} /></header>
      <Minutes days={+days} />
      <ul class="werte">
        <Wert v={plural(streak, 'Tag', 'Tage')} text={`in Folge, Rekord ${s.streak.best}`} share={s.streak.best ? streak / s.streak.best : 0} />
        <Wert v={`${hours < 10 ? hours.toLocaleString('de-DE', { maximumFractionDigits: 1 }) : Math.round(hours)} Std.`} text={`geübt, nächste Marke ${goal}`} share={hours / goal} />
        {piano > 0 && horn > 0 && <><Wert v={span(piano)} text="davon am Klavier" share={piano / hours} als="piano" /><Wert v={span(horn)} text="davon an der Trompete" share={horn / hours} als="trumpet" /></>}
        <Wert v={`${stages}`} text={`von ${all} Stufen`} share={stages / all} />
        <Wert v={`${pieces}`} text={`von ${library} Stücken mit zwei Sternen`} share={pieces / library} />
        {on === 'trumpet' ? <Wert v={`${sure}`} text={`von ${FIVE.length} Griffen sicher`} share={sure / FIVE.length} /> : <Wert v={`${sure}`} text={`von ${NOTES} Noten sicher gelesen`} share={sure / NOTES} />}
      </ul>
      <section><h2>Erfolge <span class="muted num">{got} von {BADGES.length}</span></h2>
        <div class="rows two">{BADGES.map((b) => <Zeile title={b.name} sub={b.text} w={s.badges[b.id] ? 2 : 0} right={s.badges[b.id] ? new Date(s.badges[b.id]).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }) : undefined} />)}</div></section>
      {s.sessions.length > 0 && <section><h2>Letzte Lektionen</h2>
        <div class="rows two">{s.sessions.slice(-8).reverse().map((x) => {
          const min = Math.max(1, Math.round(x.seconds / 60))
          return <Zeile title={new Date(x.at).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })} sub={`${MODES[x.mode].name}, ${min} Min.${x.on ? ', Trompete' : ''}`} right={<span class="num">+{x.xp}</span>} w={2} len={(min / 50) * 100} />
        })}</div></section>}
    </div>
  )
}
/** Verschiedene Noten, die in den Leseübungen vorkommen: Violinschlüssel C4–E6, Bassschlüssel C2–C4 */
const NOTES = 54
