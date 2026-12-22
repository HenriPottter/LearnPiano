import { useEffect, useState } from 'preact/hooks'
import { LESSONS, UNITS } from '../content/index.ts'
import { ensureToday, levelOf, levelTitle, liveStreak, QUEST_DEFS } from '../state/game.ts'
import { buildSession, expressRun, EXPRESS_LIMIT, MODES, nextLesson, openDepth, type Block } from '../state/session.ts'
import { dayKey, store, useStore, type Mode } from '../state/store.ts'
import { Bar, Icon, Modal, plural } from './kit.tsx'
import { go } from './nav.ts'
import { Saite, type Weight } from './saite.tsx'
import { ExpressNote, startSession } from './session.tsx'

export function Home() {
  const s = useStore((x) => x)
  const [mode, setMode] = useState<Mode>('standard')
  const [ask, setAsk] = useState(false)
  useEffect(ensureToday, [])
  const lesson = nextLesson(s)
  const lv = levelOf(s.xp)
  const streak = liveStreak(s.streak)
  const exp = expressRun(s.sessions)
  const today = Math.floor((s.activity[dayKey()] ?? 0) / 60)
  const plan = buildSession(s, mode)
  const open = openDepth(s)
  const begin = () => { if (mode === 'express' && exp >= EXPRESS_LIMIT) setAsk(true); else startSession(mode) }
  // Zeitachse: Die Seitenbreite entspricht 50 Minuten, jeder Abschnitt ist eine Saite in seiner echten Länge
  const total = plan.reduce((a, b) => a + b.minutes, 0)
  const span = Math.max(50, total)
  let at = 0
  const rows = plan.map((b) => { const from = at; at += b.minutes; return { b, from, late: from + b.minutes / 2 > span * 0.62 } })
  const heft = (b: Block): Weight => (b.type === 'lesson' ? (b.catchUp ? 1 : MODES[mode].depth) : b.type === 'piece' ? (Math.max(1, s.pieces[b.piece]?.stars ?? 0) as Weight) : 1)
  const ends = (Object.keys(MODES) as Mode[]).map((m) => MODES[m].minutes)
  const lessons = LESSONS.filter((l) => s.lessons[l.id]).length
  return (
    <div class="page home">
      <header class="home-head">
        <div>
          <p class="kick">{lesson ? `Kapitel ${UNITS.indexOf(lesson.unit) + 1}, ${lesson.unit.title}` : 'Alle Lektionen geschafft'}</p>
          {s.running
            ? <><h1>{s.running.blocks[s.running.index].title}</h1><p>Angefangene Einheit: {MODES[s.running.mode].name}, Abschnitt {s.running.index + 1} von {s.running.blocks.length}</p></>
            : <><h1>{lesson ? lesson.title : 'Repertoire und Training'}</h1><p>{lesson ? lesson.goal : 'Frische deine Stücke auf und lies neue Noten.'}</p></>}
        </div>
        <div class="home-go">
          {s.running
            ? <><button type="button" class="btn primary big" onClick={() => go({ name: 'session' })}><Icon n="play" s={24} fill />Weitermachen</button><button type="button" class="btn ghost" onClick={() => store.set((x) => ({ ...x, running: null }))}>Verwerfen</button></>
            : <button type="button" class="btn primary big" onClick={begin}><Icon n="play" s={24} fill />Einheit starten</button>}
        </div>
      </header>

      {exp >= EXPRESS_LIMIT && !s.running && <ExpressNote n={exp} />}

      {s.running ? (
        <ol class="running">{s.running.blocks.map((b, i) => <li style={{ flexGrow: b.minutes }} class={i === s.running!.index ? 'on' : ''}><span>{b.title}</span><Saite w={i < s.running!.index ? 2 : i === s.running!.index ? 1 : 0} live={i === s.running!.index} /></li>)}</ol>
      ) : (
        <section class="today" style={{ '--e1': `${(ends[0] / span) * 100}%`, '--e2': `${(ends[1] / span) * 100}%`, '--e3': `${(ends[2] / span) * 100}%` }}>
          <div class="modes" role="radiogroup" aria-label="Länge der Einheit">
            {(Object.keys(MODES) as Mode[]).map((m) => (
              <button type="button" role="radio" aria-checked={mode === m} class={`mode${mode === m ? ' on' : ''}`} onClick={() => setMode(m)}>
                <b>{MODES[m].minutes}<small> Min.</small></b><span>{MODES[m].name}</span><small>{MODES[m].text}</small>
              </button>
            ))}
          </div>
          <ol class="plan" key={mode}>{rows.map(({ b, from, late }, i) => (
            <li class={late ? 'late' : ''} style={{ '--from': `${(from / span) * 100}%`, '--rest': `${100 - ((from + b.minutes) / span) * 100}%`, '--i': i }}>
              <span class="lab"><b>{b.type === 'lesson' && !b.catchUp ? `Lektion: ${b.title}` : b.title}</b> <small class="num">{b.minutes} Min.</small></span>
              <Saite w={heft(b)} style={{ width: `${(b.minutes / (late ? from + b.minutes : span - from)) * 100}%` }} />
            </li>
          ))}</ol>
          {mode === 'express' && open.length > 0 && <p class="muted small">Bei {plural(open.length, 'Lektion fehlt', 'Lektionen fehlen')} noch der Standardteil. Er wird in längeren Einheiten nachgeholt.</p>}
        </section>
      )}

      <div class="below">
        <section>
          <h2>Tagesaufgaben</h2>
          <ul class="quests">
            {s.quests.list.map((q) => {
              const d = QUEST_DEFS[q.id]
              return <li class={q.claimed ? 'done' : ''}><span class="box">{q.claimed && <Icon n="check" s={18} />}</span><span>{d.text(q.need)}{!q.claimed && q.need > 1 && <small class="muted"> {q.have}/{q.need}</small>}</span><span class="xp">+{d.xp}</span></li>
            })}
          </ul>
        </section>
        <section class="tallies">
          <div><p><b class="num">{today}</b> von {s.settings.goalMinutes} Min. heute</p><Bar v={today} max={s.settings.goalMinutes} label="Tagesziel" /></div>
          <div><p><b class="num">{lv.into}</b> von {lv.need} Punkten bis Level {lv.level + 1}</p><Bar v={lv.into} max={lv.need} label="Punkte bis zum nächsten Level" /></div>
          <div><p><b class="num">{lessons}</b> von {LESSONS.length} Lektionen</p><Bar v={lessons} max={LESSONS.length} label="Lektionen" /></div>
        </section>
        <section class="serie">
          <p class={s.streak.last === dayKey() ? 'lit' : ''}><b class="num">{streak}</b><span>{streak === 1 ? 'Tag' : 'Tage'} in Folge</span></p>
          <p class="muted">Level {lv.level}, {levelTitle(lv.level)}{s.streak.shields > 0 ? `. ${plural(s.streak.shields, 'Schutztag', 'Schutztage')} in Reserve` : ''}</p>
        </section>
      </div>

      {ask && (
        <Modal title="Wieder Express?" onClose={() => setAsk(false)}>
          <p>Deine letzten {exp} Einheiten waren Express. Für sichere Fortschritte brauchst du regelmäßig auch Training und Repertoire. Hast du heute 30 Minuten?</p>
          <div class="row wrap end">
            <button type="button" class="btn" onClick={() => startSession('express')}>Trotzdem Express</button>
            <button type="button" class="btn primary" onClick={() => startSession('standard')}>Standard starten</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
