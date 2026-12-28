import { useEffect, useState } from 'preact/hooks'
import { defOf } from '../content/index.ts'
import { skillDef, topicById } from '../content/skills.ts'
import { ensureToday, levelOf, levelTitle, liveStreak, QUEST_DEFS, restedOther } from '../state/game.ts'
import { buildSession, expressRun, EXPRESS_LIMIT, HORN_TEXT, MODES, openDepth, type Block } from '../state/session.ts'
import { readySkills, stagesOf } from '../state/skills.ts'
import { dayKey, focusOf, runOf, sessionsOf, useStore, type AppState, type Instrument, type Mode } from '../state/store.ts'
import { heft, Mini } from './badge.tsx'
import { Bar, Icon, Modal, plural, useWidth } from './kit.tsx'
import { go } from './nav.ts'
import { Saite } from './saite.tsx'
import { dropSession, ExpressNote, startSession } from './session.tsx'
import { choose, hornStarts, Kick, TrumpetStart } from './trumpet.tsx'

/** Womit sich ein Abschnitt vorstellt: Thema, Stück oder Kompetenz, dazu was dort passiert */
function describe(b: Block, on: Instrument): [title: string, sub: string] {
  const name = skillDef(b.skill).name
  if (b.type === 'topic') return [topicById(b.topic, on)!.title, `${name}, ${b.catchUp ? 'nachholen' : 'neues Thema'}`]
  if (b.type === 'piece') return [defOf(b.piece).title, b.review ? 'Repertoire, Wiederholung' : 'Repertoire, neues Stück']
  return b.warm ? ['Aufwärmen', name] : [name, `Übungen, Stufe ${b.level}`]
}
/** Der wichtigste Abschnitt steht als Überschrift über der Lektion */
const mainOf = (plan: Block[]) => plan.find((b) => b.type === 'topic' && !b.catchUp) ?? plan.filter((b) => b.type !== 'train' || !b.warm).sort((a, b) => b.minutes - a.minutes)[0] ?? plan[0]

/** Zeitachse: Die Seitenbreite entspricht 50 Minuten. Jeder Abschnitt ist eine Saite in seiner echten Länge, am Ende ihr Wirbel.
    An der Trompete ist beides eine Zeichnung, denn dort läuft das Rohr ohne Absatz in die Windung. */
function Plan({ plan, span, s, now }: { plan: Block[]; span: number; s: AppState; /** Laufender Abschnitt einer angefangenen Lektion */ now?: number }) {
  let at = 0
  const [ref, w] = useWidth<HTMLOListElement>()
  const horn = s.instrument === 'trumpet'
  return (
    <ol class="plan" ref={ref}>{plan.map((b, i) => {
      const from = (at / span) * 100
      at += b.minutes
      const to = (at / span) * 100
      const [title, sub] = describe(b, s.instrument)
      const { level, points } = s.skills[b.skill]
      return (
        <li key={`${plan.length}-${b.id}`} class={`${from > 100 - to ? 'late' : ''}${now !== undefined && i < now ? ' past' : ''}`} style={{ '--from': `${from}%`, '--to': `${to}%`, '--i': i }} aria-current={i === now ? 'step' : undefined}>
          {!horn && <Saite w={now === undefined ? heft(level) : i < now ? 2 : 0} live={i === now} />}
          <Mini id={b.skill} level={level} p={points / 100} size={42} tail={horn ? Math.max(0, Math.min((to / 100) * w, w - 32) - (from / 100) * w) * (72 / 42) : undefined} stand={now === undefined ? undefined : i < now ? 'past' : i === now ? 'now' : 'next'} />
          <span class="lab"><b>{title}</b><small>{sub}, <span class="num">{b.minutes} Min.</span></small></span>
        </li>
      )
    })}</ol>
  )
}

/** Tagesaufgaben, Zahlen und Serie. Sie zählen für beide Instrumente gemeinsam, die Stufen gehören zum gewählten. */
function Below() {
  const s = useStore((x) => x)
  const { have, all } = stagesOf(s)
  const lv = levelOf(s.xp)
  const streak = liveStreak(s.streak)
  const today = Math.floor((s.activity[dayKey()] ?? 0) / 60)
  return (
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
        <div><p><b class="num">{have}</b> von {all} Stufen</p><Bar v={have} max={all} label="Bestandene Stufen" /></div>
      </section>
      <section class="serie">
        <p class={s.streak.last === dayKey() ? 'lit' : ''}><b class="num">{streak}</b><span>{streak === 1 ? 'Tag' : 'Tage'} in Folge</span></p>
        <p class="muted">Level {lv.level}, {levelTitle(lv.level)}{s.streak.shields > 0 ? `. ${plural(s.streak.shields, 'Schutztag', 'Schutztage')} in Reserve` : ''}</p>
      </section>
    </div>
  )
}

/** Ein Instrument lag mehr als drei Tage: Hinweis mit dem Weg dorthin */
function Rested() {
  const s = useStore((x) => x)
  const r = restedOther(s)
  if (!r) return null
  const horn = r.on === 'trumpet'
  return (
    <div class="note"><Icon n="clock" s={22} /><span><b>{horn ? 'Trompete' : 'Klavier'} zuletzt vor {r.days} Tagen.</b></span>
      <button type="button" class="btn small" onClick={() => choose(r.on)}>{horn ? 'Zur Trompete' : 'Zum Klavier'}</button></div>
  )
}

export function Home() {
  useEffect(ensureToday, [])
  const starts = useStore((s) => s.instrument === 'trumpet' && hornStarts(s))
  return <div class="page home">{starts ? <TrumpetStart /> : <Today />}<Below /></div>
}
/** Nächste oder angefangene Lektion am gewählten Instrument */
function Today() {
  const s = useStore((x) => x)
  const [mode, setMode] = useState<Mode>('standard')
  const [ask, setAsk] = useState(false)
  const on = s.instrument
  const exp = expressRun(sessionsOf(s))
  const plan = buildSession(s, mode)
  const open = openDepth(s)
  const ready = readySkills(s)
  const begin = () => { if (mode === 'express' && exp >= EXPRESS_LIMIT) setAsk(true); else startSession(mode) }
  const main = mainOf(plan)
  const span = Math.max(50, plan.reduce((a, b) => a + b.minutes, 0))
  const ends = (Object.keys(MODES) as Mode[]).map((m) => MODES[m].minutes)
  const run = runOf(s)
  const focus = focusOf(s)
  const now = run ? run.blocks[run.index] : main
  const topic = now.type === 'topic' ? topicById(now.topic, on) : undefined
  return (
    <>
      <header class="home-head">
        <div>
          <Kick>{run ? `Angefangene ${MODES[run.mode].name}-Lektion, Abschnitt ${run.index + 1} von ${run.blocks.length}` : `Nächste Lektion${focus ? `, Schwerpunkt ${skillDef(focus).name}` : ''}`}</Kick>
          <h1>{describe(now, on)[0]}</h1>
          <p>{topic ? topic.goal : now.type === 'piece' ? describe(now, on)[1] : skillDef(now.skill).text}</p>
        </div>
        <div class="home-go">
          {run
            ? <><button type="button" class="btn primary big" onClick={() => go({ name: 'session' })}><Icon n="play" s={24} fill />Weitermachen</button><button type="button" class="btn ghost" onClick={dropSession}>Lektion verwerfen</button></>
            : <button type="button" class="btn primary big" onClick={begin}><Icon n="play" s={24} fill />Lektion starten</button>}
        </div>
      </header>

      {exp >= EXPRESS_LIMIT && !run && <ExpressNote n={exp} />}

      <Rested />

      {ready.length > 0 && !run && (
        <ul class="ready">{ready.slice(0, 3).map((id) => <li><Mini id={id} level={s.skills[id].level} p={1} size={58} /><span><b>{skillDef(id).name}</b><small>Kreis voll, bereit für Stufe {s.skills[id].level + 1}</small></span><button type="button" class="btn small" aria-label={`Test in ${skillDef(id).name} starten`} onClick={() => go({ name: 'test', id })}>Test starten</button></li>)}
          {ready.length > 3 && <li><button type="button" class="btn ghost small" onClick={() => go({ name: 'skills' })}>{plural(ready.length - 3, 'weiterer Test', 'weitere Tests')}</button></li>}
        </ul>
      )}

      {run ? (
        <section class="today"><Plan plan={run.blocks} span={Math.max(50, run.blocks.reduce((a, b) => a + b.minutes, 0))} s={s} now={run.index} /></section>
      ) : (
        <section class="today" style={{ '--e1': `${(ends[0] / span) * 100}%`, '--e2': `${(ends[1] / span) * 100}%`, '--e3': `${(ends[2] / span) * 100}%` }}>
          <div class="modes" role="radiogroup" aria-label="Länge der Lektion">
            {(Object.keys(MODES) as Mode[]).map((m) => (
              <button type="button" role="radio" aria-checked={mode === m} class={`mode${mode === m ? ' on' : ''}`} onClick={() => setMode(m)}>
                <b>{MODES[m].minutes}<small> Min.</small></b><span>{MODES[m].name}</span><small>{on === 'trumpet' ? HORN_TEXT[m] : MODES[m].text}</small>
              </button>
            ))}
          </div>
          <Plan key={mode} plan={plan} span={span} s={s} />
          {mode === 'express' && open.length > 0 && <p class="muted small">Bei {plural(open.length, 'Thema fehlt', 'Themen fehlen')} noch der Standardteil. Er wird in längeren Lektionen nachgeholt.</p>}
        </section>
      )}

      {ask && (
        <Modal title="Wieder Express?" onClose={() => setAsk(false)}>
          <p>Deine letzten {exp} Lektionen waren Express. Für sichere Fortschritte brauchst du regelmäßig auch Übungen und Repertoire. Hast du heute 30 Minuten?</p>
          <div class="row wrap end">
            <button type="button" class="btn" onClick={() => startSession('express')}>Trotzdem Express</button>
            <button type="button" class="btn primary" onClick={() => startSession('standard')}>Standard starten</button>
          </div>
        </Modal>
      )}
    </>
  )
}
