import { useEffect, useState } from 'preact/hooks'
import { LESSONS, UNITS } from '../content/index.ts'
import { ensureToday, levelOf, levelTitle, liveStreak, QUEST_DEFS } from '../state/game.ts'
import { buildSession, expressRun, EXPRESS_LIMIT, MODES, nextLesson, openDepth } from '../state/session.ts'
import { dayKey, store, useStore, type Mode } from '../state/store.ts'
import { Bar, Icon, Modal, plural } from './kit.tsx'
import { go } from './nav.ts'
import { blockIcon, ExpressNote, startSession } from './session.tsx'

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
  const hour = new Date().getHours()
  return (
    <div class="page home">
      <header class="page-head">
        <div><h1>{hour < 11 ? 'Guten Morgen' : hour < 18 ? 'Schön, dass du da bist' : 'Guten Abend'}</h1>
          <p class="muted">{lesson ? `Kapitel ${UNITS.indexOf(lesson.unit) + 1}: ${lesson.unit.title}` : 'Du hast alle Lektionen geschafft.'}</p></div>
        <div class="pills">
          <span class={`pill${s.streak.last === dayKey() ? ' lit' : ''}`} title="Tage in Folge geübt"><Icon n="flame" s={20} />{plural(streak, 'Tag', 'Tage')}</span>
          <span class="pill" title={levelTitle(lv.level)}><Icon n="star" s={20} />Level {lv.level}</span>
        </div>
      </header>

      {exp >= EXPRESS_LIMIT && !s.running && <ExpressNote n={exp} />}

      <div class="home-grid">
        <section class="today">
          {s.running ? (
            <>
              <h2>Angefangene Einheit</h2>
              <p>{MODES[s.running.mode].name}, Abschnitt {s.running.index + 1} von {s.running.blocks.length}: {s.running.blocks[s.running.index].title}</p>
              <Bar v={s.running.index} max={s.running.blocks.length} label="Fortschritt der Einheit" />
              <div class="row wrap">
                <button type="button" class="btn primary big" onClick={() => go({ name: 'session' })}><Icon n="play" s={24} fill />Weitermachen</button>
                <button type="button" class="btn ghost" onClick={() => store.set((x) => ({ ...x, running: null }))}>Verwerfen</button>
              </div>
            </>
          ) : (
            <>
              <h2>{lesson ? lesson.title : 'Repertoire und Training'}</h2>
              <p>{lesson ? lesson.goal : 'Frische deine Stücke auf und lies neue Noten.'}</p>
              <div class="modes" role="radiogroup" aria-label="Länge der Einheit">
                {(Object.keys(MODES) as Mode[]).map((m) => (
                  <button type="button" role="radio" aria-checked={mode === m} class={`mode${mode === m ? ' on' : ''}`} onClick={() => setMode(m)}>
                    <b>{MODES[m].minutes}<small> Min.</small></b><span>{MODES[m].name}</span><small>{MODES[m].text}</small>
                  </button>
                ))}
              </div>
              <ol class="plan">{plan.map((b) => <li><Icon n={blockIcon(b)} s={20} /><span>{b.type === 'lesson' && !b.catchUp ? `Lektion: ${b.title}` : b.title}</span><span class="muted num">{b.minutes} Min.</span></li>)}</ol>
              <button type="button" class="btn primary big" onClick={begin}><Icon n="play" s={24} fill />Einheit starten</button>
              {mode === 'express' && open.length > 0 && <p class="muted small">Bei {plural(open.length, 'Lektion fehlt', 'Lektionen fehlen')} noch der Standardteil. Er wird in längeren Einheiten nachgeholt.</p>}
            </>
          )}
        </section>

        <div class="side">
          <section class="panel">
            <div class="row between"><h3>Heute</h3><span class="muted num">{today} / {s.settings.goalMinutes} Min.</span></div>
            <Bar v={today} max={s.settings.goalMinutes} label="Tagesziel" />
            <ul class="quests">
              {s.quests.list.map((q) => {
                const d = QUEST_DEFS[q.id]
                return <li class={q.claimed ? 'done' : ''}><span class="box">{q.claimed && <Icon n="check" s={18} />}</span><span>{d.text(q.need)}{!q.claimed && q.need > 1 && <small class="muted"> {q.have}/{q.need}</small>}</span><span class="xp">+{d.xp}</span></li>
              })}
            </ul>
          </section>
          <section class="panel">
            <div class="row between"><h3>{levelTitle(lv.level)}</h3><span class="muted num">{lv.into} / {lv.need}</span></div>
            <Bar v={lv.into} max={lv.need} label="Punkte bis zum nächsten Level" />
            <p class="muted small">{LESSONS.filter((l) => s.lessons[l.id]).length} von {LESSONS.length} Lektionen{s.streak.shields > 0 ? ` · ${plural(s.streak.shields, 'Schutztag', 'Schutztage')} für deine Serie` : ''}</p>
          </section>
        </div>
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
