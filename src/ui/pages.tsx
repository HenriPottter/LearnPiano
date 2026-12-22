import { useMemo, useState } from 'preact/hooks'
import { LESSONS, LIBRARY, PIECES, UNITS, lessonById, scoreOf, type Genre } from '../content/index.ts'
import { keyName } from '../music/pitch.ts'
import { secondsPerTick } from '../music/score.ts'
import { currentUnit, isPassed, nextLesson } from '../state/session.ts'
import { dayKey, store, useStore } from '../state/store.ts'
import { Icon, Seg, Stars } from './kit.tsx'
import { back, go } from './nav.ts'
import { Practice } from './practice.tsx'
import { Saite, type Weight } from './saite.tsx'
import { bookResult, LessonRunner, plainTitle } from './steps.tsx'

export function Path() {
  const s = useStore((x) => x)
  const nx = nextLesson(s)
  const [open, setOpen] = useState(Math.max(0, UNITS.findIndex((u) => u.id === (nx?.unit.id ?? UNITS[UNITS.length - 1].id))))
  const u = UNITS[open]
  const done = LESSONS.filter((l) => s.lessons[l.id]).length
  const count = (x: (typeof UNITS)[number]) => x.lessons.filter((l) => s.lessons[l.id]).length
  const weight = (id: string, unit: string): Weight => s.lessons[id]?.depth ?? (s.skipped.includes(unit) ? 1 : 0)
  return (
    <div class="page path">
      <div class="harp" role="group" aria-label="Kapitel">
        {UNITS.map((x, i) => {
          const c = count(x)
          const skip = s.skipped.includes(x.id) && !c
          return (
            <button type="button" class={`chap${i === open ? ' on' : ''}${c === x.lessons.length || skip ? ' done' : ''}`} style={{ flexGrow: x.lessons.length }} aria-pressed={i === open} aria-label={`Kapitel ${i + 1}: ${x.title}, ${skip ? 'übersprungen' : `${c} von ${x.lessons.length} Lektionen`}`} onClick={() => setOpen(i)}>
              <span class="strings">{x.lessons.map((l) => <Saite up w={weight(l.id, x.id)} live={nx?.id === l.id} style={{ height: `${(l.steps.length / MOST) * 100}%` }} />)}</span>
              <b>{i + 1}</b><small>{x.title}</small>
            </button>
          )
        })}
      </div>
      <header class="page-head"><div><p class="kick">Kapitel {open + 1} von {UNITS.length}{s.skipped.includes(u.id) && !count(u) ? ', übersprungen' : `, ${count(u)} von ${u.lessons.length} Lektionen`}</p><h1>{u.title}</h1><p>{u.sub}</p></div>
        <p class="legend">Jede Saite ist eine Lektion. Je länger, desto mehr Schritte; je dicker, desto gründlicher hast du sie bearbeitet. {done} von {LESSONS.length} klingen schon.</p></header>
      <ul class="lessons">{u.lessons.map((l) => {
        const r = s.lessons[l.id]
        const cur = nx?.id === l.id
        return (
          <li><button type="button" class={`lesson-row${cur ? ' cur' : ''}`} onClick={() => go({ name: 'lesson', id: l.id })}>
            <span class="row-t"><b>{l.title}</b><small>{l.goal}</small></span>
            {cur ? <span class="cue">Als Nächstes</span> : r ? <><small class="depth-name">{DEPTH[r.depth - 1]}</small><Stars n={r.stars} s={20} /></> : null}
            <Saite w={weight(l.id, u.id)} live={cur} />
          </button></li>
        )
      })}</ul>
    </div>
  )
}

const MOST = Math.max(...LESSONS.map((l) => l.steps.length))
const DEPTH = ['Kern', 'Standard', 'Mit Vertiefung']

export function LessonPage({ id, depth }: { id: string; depth?: 1 | 2 | 3 }) {
  const l = lessonById(id)
  const rec = useStore((s) => s.lessons[id])
  const passed = useStore((s) => (l ? isPassed(s, id) : false))
  if (!l) return null
  const unit = UNITS.indexOf(l.unit) + 1
  if (depth) return <LessonRunner id={id} depths={[1, 2, 3].filter((d) => d <= depth)} unit={unit} onFinish={() => back({ name: 'path' })} onExit={() => back({ name: 'path' })} />
  const n = (d: number) => l.steps.filter((x) => (x.depth ?? 1) <= d).length
  const steps = l.steps.map((x) => ({ t: plainTitle(x.title), d: x.depth ?? 1 }))
  return (
    <div class="page narrow">
      <button type="button" class="btn ghost small mid-l" onClick={() => back({ name: 'path' })}><Icon n="back" s={20} />Lehrgang</button>
      <header class="page-head"><div><p class="kick">Kapitel {unit}, Lektion {l.no}</p><h1>{l.title}</h1><p>{l.goal}</p></div>{rec && <Stars n={rec.stars} s={26} />}</header>
      <ol class="step-list">{steps.map((x) => <li><Saite w={x.d as Weight} /><span>{x.t}</span></li>)}</ol>
      <div class="modes pickdepth">
        {([1, 2, 3] as const).map((d) => <button type="button" class="mode" onClick={() => go({ name: 'lesson', id, depth: d })}><b>{n(d)}<small> Schritte</small></b><span>{DEPTH[d - 1]}</span><Saite w={d} /></button>)}
      </div>
      {!passed && nextLesson(store.get())?.id !== id && <p class="muted small">Diese Lektion baut auf früheren auf. Du kannst sie trotzdem jederzeit öffnen.</p>}
    </div>
  )
}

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
  const pieces = useStore((s) => s.pieces)
  const unit = useStore(currentUnit)
  const [g, setG] = useState<string>('Alle')
  const today = dayKey()
  const list = LIBRARY.filter((l) => g === 'Alle' || l.genre === g)
  const groups = [
    { t: 'Heute wiederholen', l: list.filter((l) => pieces[l.id]?.due <= today) },
    { t: 'Passt zu dir', l: list.filter((l) => l.level <= unit && !(pieces[l.id]?.due <= today)).sort((a, b) => b.level - a.level) },
    { t: 'Kommt später', l: list.filter((l) => l.level > unit && !(pieces[l.id]?.due <= today)) },
  ]
  return (
    <div class="page">
      <header class="page-head"><div><h1>Repertoire</h1><p>{LIBRARY.length} Stücke, alle offen. Die Saite zeigt, wie lange ein Stück dauert, und wird mit jedem Stern dicker.</p></div></header>
      <div class="scroll-x"><Seg label="Musikrichtung" value={g} onChange={setG} options={GENRES.map((x) => [x, x])} /></div>
      {groups.filter((x) => x.l.length).map((x) => (
        <section class="shelf"><h2>{x.t}</h2>
          <div class="pieces">{x.l.map((l) => {
            const p = PIECES.get(l.id)!
            const r = pieces[l.id]
            const sec = seconds(l.id)
            return (
              <button type="button" class="piece" onClick={() => go({ name: 'piece', id: l.id })}>
                <span class="lvl-no num" title={`Stufe ${l.level} von 10`}>{l.level}</span>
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
  const def = PIECES.get(id)
  const sys = useStore((s) => s.settings.names)
  const score = useMemo(() => (def ? scoreOf(id) : null), [id])
  if (!def || !score) return null
  return (
    <div class="step fill solo">
      <div class="row solo-head">
        <button type="button" class="icon-btn" aria-label="Zurück" onClick={() => back({ name: 'library' })}><Icon n="back" /></button>
        <h1 class="step-title">{def.title} <span class="muted small">{def.composer ? `${def.composer} · ` : ''}{keyName(def.key, sys)} · {def.time.join('/')}-Takt</span></h1>
      </div>
      <Practice score={score} onResult={(r, st) => bookResult(def, r, st, true, true)} />
    </div>
  )
}
