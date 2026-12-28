import { useMemo, useState } from 'preact/hooks'
import { defOf, libraryOn, scoreOf, type Genre } from '../content/index.ts'
import { REPERTOIRE_OF } from '../content/skills.ts'
import { keyName } from '../music/pitch.ts'
import { secondsPerTick } from '../music/score.ts'
import { gradeOf } from '../state/skills.ts'
import { dayKey, piecesOf, useStore } from '../state/store.ts'
import { useCredit } from './credit.ts'
import { Icon, Seg, Stars } from './kit.tsx'
import { back, go } from './nav.ts'
import { Practice } from './practice.tsx'
import { Saite, type Weight } from './saite.tsx'
import { bookResult, starPoints } from './steps.tsx'

const GENRES: (Genre | 'Alle')[] = ['Alle', 'Lieder', 'Klassik', 'Pop', 'Blues & Jazz']
/** Spieldauer im Originaltempo in Sekunden */
const secs = new Map<string, number>()
const seconds = (id: string) => {
  if (!secs.has(id)) { const x = scoreOf(id); secs.set(id, Math.round(x.length * secondsPerTick(x.def))) }
  return secs.get(id)!
}
/** Volle Saitenlänge in der Stückeliste: zwei Minuten */
const LONG = 120
export function Library() {
  const on = useStore((s) => s.instrument)
  const all = libraryOn(on)
  const pieces = useStore(piecesOf)
  const grade = useStore((s) => gradeOf(s, REPERTOIRE_OF[on]))
  const [g, setG] = useState<string>('Alle')
  const today = dayKey()
  const list = all.filter((l) => g === 'Alle' || l.genre === g)
  const groups = [
    { t: 'Heute wiederholen', l: list.filter((l) => pieces[l.id]?.due <= today) },
    { t: 'Passt zu dir', l: list.filter((l) => l.level <= grade && !(pieces[l.id]?.due <= today)).sort((a, b) => b.level - a.level) },
    { t: 'Kommt später', l: list.filter((l) => l.level > grade && !(pieces[l.id]?.due <= today)) },
  ]
  return (
    <div class="page">
      <header class="page-head"><div><h1>Repertoire</h1><p>{all.length}{` Stücke, alle offen. ${on === 'trumpet' ? 'Das Rohr' : 'Die Saite'} zeigt, wie lange ein Stück dauert, und wird mit jedem Stern dicker.`}</p></div></header>
      {on === 'piano' && <div class="scroll-x"><Seg label="Musikrichtung" value={g} onChange={setG} options={GENRES.map((x) => [x, x])} /></div>}
      {groups.filter((x) => x.l.length).map((x) => (
        <section class="shelf"><h2>{x.t}</h2>
          <div class="pieces">{x.l.map((l) => {
            const p = defOf(l.id)
            const r = pieces[l.id]
            const sec = seconds(l.id)
            return (
              <button type="button" class="piece" onClick={() => go({ name: 'piece', id: l.id })}>
                <span class="lvl-no num" title={`Schwierigkeit ${l.level} von 10`}>{l.level}</span>
                <span class="row-t"><b>{p.title}</b><small>{p.composer ? `${p.composer} · ` : ''}{l.note}</small></span>
                <Stars n={r?.stars ?? 0} s={18} />
                <span class="dauer"><Saite w={(r?.stars ?? 0) as Weight} style={{ width: `${Math.min(100, (sec / LONG) * 100)}%` }} /><small class="num">{Math.floor(sec / 60)}:{String(sec % 60).padStart(2, '0')}</small></span>
              </button>
            )
          })}</div>
        </section>
      ))}
    </div>
  )
}

export function PiecePage({ id }: { id: string }) {
  const on = useStore((s) => s.instrument)
  const def = defOf(id)
  const sys = useStore((s) => s.settings.names)
  const score = useMemo(() => scoreOf(id, undefined, on), [id])
  const credit = useCredit(REPERTOIRE_OF[on])
  return (
    <div class="step fill solo">
      <div class="row solo-head">
        <button type="button" class="icon-btn" aria-label="Zurück" onClick={() => back({ name: 'library' })}><Icon n="back" /></button>
        <h1 class="step-title">{def.title} <span class="muted small">{def.composer ? `${def.composer} · ` : ''}{keyName(def.key, sys)} · {def.time.join('/')}-Takt</span></h1>
      </div>
      <Practice score={score} onResult={(r, st, h) => { bookResult(def, r, st, true, h === 'both'); credit(starPoints(st), Math.max(1, (seconds(id) / 60) * 1.4)) }} />
    </div>
  )
}
