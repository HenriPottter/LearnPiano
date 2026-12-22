import { useMemo, useState } from 'preact/hooks'
import { LIBRARY, PIECES, UNITS, lessonById, scoreOf, type Genre } from '../content/index.ts'
import { keyName } from '../music/pitch.ts'
import { currentUnit, isPassed, MODES, nextLesson } from '../state/session.ts'
import { dayKey, store, useStore } from '../state/store.ts'
import { Icon, Seg, Stars } from './kit.tsx'
import { back, go } from './nav.ts'
import { Practice } from './practice.tsx'
import { bookResult, LessonRunner, plainTitle } from './steps.tsx'

export function Path() {
  const s = useStore((x) => x)
  const nx = nextLesson(s)
  const [open, setOpen] = useState(nx?.unit.id ?? UNITS[UNITS.length - 1].id)
  return (
    <div class="page">
      <header class="page-head"><div><h1>Lehrgang</h1><p class="muted">Zehn Kapitel vom ersten Ton bis zu Chopin.</p></div></header>
      <div class="units">
        {UNITS.map((u, i) => {
          const done = u.lessons.filter((l) => s.lessons[l.id]).length
          const skip = s.skipped.includes(u.id)
          const isOpen = open === u.id
          return (
            <section class={`unit${isOpen ? ' open' : ''}`}>
              <button type="button" class="unit-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? '' : u.id)}>
                <span class={`unit-no${done === u.lessons.length || skip ? ' done' : ''}`}>{done === u.lessons.length ? <Icon n="check" s={22} /> : i + 1}</span>
                <span class="unit-t"><b>{u.title}</b><small>{u.sub}</small></span>
                <span class="muted num">{skip && !done ? 'übersprungen' : `${done}/${u.lessons.length}`}</span>
              </button>
              {isOpen && <ul class="lessons">{u.lessons.map((l) => {
                const r = s.lessons[l.id]
                const cur = nx?.id === l.id
                return (
                  <li><button type="button" class={`lesson-row${cur ? ' cur' : ''}`} onClick={() => go({ name: 'lesson', id: l.id })}>
                    <span class="ls">{r ? <Icon n="check" s={20} /> : cur ? <Icon n="play" s={18} fill /> : <i />}</span>
                    <span class="unit-t"><b>{l.title}</b><small>{l.goal}</small></span>
                    {r && <span class="depth" title={`Bearbeitet: ${MODES[(['express', 'standard', 'deep'] as const)[r.depth - 1]].name}`}>{[1, 2, 3].map((d) => <i class={d <= r.depth ? 'on' : ''} />)}</span>}
                    {r && <Stars n={r.stars} s={16} />}
                  </button></li>
                )
              })}</ul>}
            </section>
          )
        })}
      </div>
    </div>
  )
}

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
      <button type="button" class="btn ghost small" onClick={() => back({ name: 'path' })}><Icon n="back" s={20} />Lehrgang</button>
      <header class="page-head"><div><p class="muted">Kapitel {unit}, Lektion {l.no}</p><h1>{l.title}</h1><p>{l.goal}</p></div>{rec && <Stars n={rec.stars} s={26} />}</header>
      <ul class="step-list">{steps.map((x) => <li><span class="depth">{[1, 2, 3].map((k) => <i class={k <= x.d ? 'on' : ''} />)}</span>{x.t}</li>)}</ul>
      <div class="modes">
        {([1, 2, 3] as const).map((d) => <button type="button" class="mode" onClick={() => go({ name: 'lesson', id, depth: d })}><b>{n(d)}<small> Schritte</small></b><span>{['Kern', 'Standard', 'Mit Vertiefung'][d - 1]}</span></button>)}
      </div>
      {!passed && nextLesson(store.get())?.id !== id && <p class="muted small">Diese Lektion baut auf früheren auf. Du kannst sie trotzdem jederzeit öffnen.</p>}
    </div>
  )
}

const GENRES: (Genre | 'Alle')[] = ['Alle', 'Lieder', 'Klassik', 'Pop', 'Blues & Jazz']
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
      <header class="page-head"><div><h1>Repertoire</h1><p class="muted">{LIBRARY.length} Stücke, jederzeit frei spielbar.</p></div></header>
      <div class="scroll-x"><Seg label="Musikrichtung" value={g} onChange={setG} options={GENRES.map((x) => [x, x])} /></div>
      {groups.filter((x) => x.l.length).map((x) => (
        <section><h2 class="sub">{x.t}</h2>
          <div class="pieces">{x.l.map((l) => {
            const p = PIECES.get(l.id)!
            const r = pieces[l.id]
            return (
              <button type="button" class="piece" onClick={() => go({ name: 'piece', id: l.id })}>
                <span class="lvl-no" title={`Stufe ${l.level} von 10`}>{l.level}</span>
                <span class="unit-t"><b>{p.title}</b><small>{p.composer ? `${p.composer} · ` : ''}{l.note}</small></span>
                <Stars n={r?.stars ?? 0} s={16} />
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
