import type { ComponentChildren } from 'preact'
import { useEffect, useMemo, useState } from 'preact/hooks'
import { chime } from '../audio/engine.ts'
import { hornOnly, lastLevel, REPERTOIRE_OF, skillDef, skillsOf, TOP, topicById, topicsOf, type SkillId, type Topic } from '../content/skills.ts'
import { paceOf, testMinutes, testSteps } from '../content/tasks.ts'
import type { Step } from '../content/types.ts'
import { hold, recordTest, type GameEvent } from '../state/game.ts'
import { blockSteps, pickPiece, trainBlock } from '../state/session.ts'
import { AFTER_FAIL, average, canTrain, CAP_OPEN, FLOOR, isEnd, isOpen, isReady, lockOf, nextTopic, openTopics, PASS, topicDone, type TestScore } from '../state/skills.ts'
import { focusOf, store, useHorn, useStore, withFocus, type AppState } from '../state/store.ts'
import { Badge, heft, ring } from './badge.tsx'
import { useCredit } from './credit.ts'
import { Foot, Icon, Modal, plural, Stars, useMic, useWidth } from './kit.tsx'
import { back, go, usePlate } from './nav.ts'
import { FACE, ring as hornRing } from './rohr.ts'
import { Saite, Zeile, type Weight } from './saite.tsx'
import { News } from './session.tsx'
import { plainTitle, Runner, StepView, TopicRun } from './steps.tsx'

const pct = (points: number) => Math.floor(points + 1e-6)
const stage = ([id, level]: [SkillId, number]) => `${skillDef(id).name} Stufe ${level}`
const listing = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} und ${a[a.length - 1]}`)

/** An der Trompete stehen Kompetenzen, für die es noch keine Themen gibt, blass da */
const isPale = (s: AppState, id: SkillId) => lastLevel(id, s.instrument) === 0

/** Was der Kreis gerade bedeutet, in einer Zeile */
export function ringText(s: AppState, id: SkillId): string {
  const { level, points } = s.skills[id]
  if (isPale(s, id)) return 'kommt später'
  // Hinter der letzten Stufe mit Trompetenthemen geht es am Klavier weiter oder vorerst gar nicht
  if (isEnd(s, id)) return hornOnly(id) ? (nextTopic(s, id) ? 'ein neues Thema wartet' : 'weitere Stufen kommen später') : points >= 100 ? 'Kreis voll, den Test machst du am Klavier' : `${pct(points)} % bis Stufe ${level + 1}, weiter am Klavier`
  const lock = lockOf(s, id)
  if (lock) return `${level ? 'weiter' : 'öffnet sich'} mit ${stage(lock)}`
  if (points >= 100) return 'Kreis voll, der Test ist bereit'
  return points >= CAP_OPEN && openTopics(s, id).length ? `${pct(points)} %, es fehlt noch ein Thema` : `${pct(points)} % bis Stufe ${level + 1}`
}

// ------------------------------------------------------------ Übersicht
function Cell({ id, s, w, plain }: { id: SkillId; s: AppState; w: number; plain?: boolean }) {
  const { level, points } = s.skills[id]
  const pale = isPale(s, id)
  const lock = lockOf(s, id)
  const locked = pale || (!!lock && !level)
  const full = isReady(s, id)
  const k = Math.min(0.745, w / 464)
  const right = 78 * (k / 0.745)
  const text = (
    <span class="cell-t">
      <b>{skillDef(id).name}</b>
      <span>{pale ? 'kommt später' : locked ? 'Noch nicht offen' : `Stufe ${level}${focusOf(s) === id && !plain ? ', dein Schwerpunkt' : ''}`}</span>
      {(!full || plain) && !pale && <small>{plain && !locked ? (full ? 'Kreis voll' : `${pct(points)} % bis Stufe ${level + 1}`) : lock ? `${level ? 'weiter' : 'ab'} ${level ? 'mit ' : ''}${stage(lock)}` : ringText(s, id)}</small>}
    </span>
  )
  return (
    <li class={`cell${locked ? ' locked' : ''}`} data-skill={id}>
      {w > 0 && <span class="cell-b" style={{ right: `${right - 104 * k}px` }}>
        {locked && <i style={{ width: `${w - right}px`, right: `${104 * k}px`, top: `${(s.instrument === 'trumpet' ? 104 - FACE : 45) * k}px` }} />}
        <Badge id={id} level={level} p={points / 100} locked={locked} tail={(w - right) / k} size={208 * k} hide={!plain} />
      </span>}
      {plain ? <div class="cell-go">{text}</div> : <button type="button" class="cell-go" aria-label={`${skillDef(id).name}, ${pale ? '' : locked ? 'noch nicht offen, ' : `Stufe ${level}, `}${ringText(s, id)}`} onClick={() => go({ name: 'skill', id })}>{text}</button>}
      {full && !plain && <button type="button" class="btn primary small cell-test" aria-label={`Test in ${skillDef(id).name} starten`} onClick={() => go({ name: 'test', id })}>Test starten</button>}
    </li>
  )
}
function Grid({ plain }: { plain?: boolean }) {
  const s = useStore((x) => x)
  const [ref, w] = useWidth<HTMLUListElement>()
  // Alle Spalten sind gleich breit: eine Messung genügt für alle Saiten
  const cols = w >= 860 ? 3 : w >= 560 ? 2 : 1
  const gap = cols > 1 ? Math.min(40, w * 0.036) : 0
  return <ul class="cells" ref={ref} style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, columnGap: `${gap}px` }}>{skillsOf(s.instrument).map((id) => <Cell key={id} id={id} s={s} w={(w - gap * (cols - 1)) / cols} plain={plain} />)}</ul>
}
export function Skills() {
  const horn = useHorn()
  return (
    <div class="page skills">
      <header class="page-head"><div><h1>Kompetenzen</h1></div><p class="legend">{horn ? 'Üben verlängert das Rohr. Ist der Kreis voll, strömt Luft hindurch und du kannst den Test machen.' : 'Üben wickelt die Saite um ihren Wirbel. Ist der Kreis voll, schwingt sie und du kannst den Test machen.'} Jede bestandene Stufe bleibt als Windung liegen.</p></header>
      <Grid />
    </div>
  )
}
/** Einmalig nach dem Umrechnen eines alten Stands */
export function Converted() {
  return (
    <div class="page skills converted">
      <header class="page-head"><div><h1>Aus deinem Lehrgang sind Kompetenzen geworden</h1><p>Jede erledigte Lektion steckt jetzt in einer dieser zwölf Kompetenzen. Punkte, Serie, Sterne und Einstellungen sind unverändert.</p></div>
        <button type="button" class="btn primary big" onClick={() => { store.set((s) => ({ ...s, converted: false })); go({ name: 'home' }, true) }}>Weiter<Icon n="next" s={24} /></button></header>
      <Grid plain />
    </div>
  )
}

// ------------------------------------------------------------ Kopf mit großem Abzeichen
/** Die Saite kommt vom linken Rand und wickelt sich rechts um den Wirbel, an der Trompete ein Rohr um den Ventilknopf. Der Text hängt darunter. */
function Hero({ id, level, p, locked, top, children }: { id: SkillId; level: number; p: number; locked?: boolean; top?: ComponentChildren; children: ComponentChildren }) {
  const [ref, w] = useWidth<HTMLElement>()
  const horn = useHorn()
  const phone = w < 620
  const size = phone ? 190 : Math.min(300, w * 0.3)
  const k = size / 208
  const r = horn ? (locked ? FACE : hornRing(level).r) : locked ? 59 : ring(level).r + (p >= 1 ? 1.6 : 0)
  // Die Saite kommt von jenseits des Rands, das Mundstück beginnt genau an ihm
  const tail = locked ? 0 : (w - size / 2 + (horn ? 0 : phone ? 16 : 32)) / k
  const y = 56
  return (
    <section class="hero" ref={ref} style={{ minHeight: `${y + r * k + size / 2}px` }}>
      {top}
      {w > 0 && <div class="hero-b" style={{ top: `${y + r * k - size / 2}px` }}><Badge id={id} level={level} p={p} locked={locked} tail={tail} size={size} /></div>}
      <div class="hero-t" style={{ paddingTop: `${phone ? y + r * k + size / 2 : y + 26}px`, paddingRight: phone ? 0 : `${size + 40}px` }}>{children}</div>
    </section>
  )
}

const DEPTH = ['Kern', 'Standard', 'Mit Vertiefung']
function topicState(s: AppState, t: Topic): string {
  const r = s.topics[t.id]
  if (r?.repeat) return 'noch einmal'
  if (r) return r.known ? 'übersprungen' : DEPTH[r.depth - 1]
  return topicDone(s, t.id) ? 'erledigt' : nextTopic(s, t.skill)?.id === t.id ? 'neu' : ''
}
/** Namen der Testaufgaben, die beim letzten Mal nicht saßen */
const weakNames = (s: AppState, id: SkillId) => {
  const { weak, level } = s.skills[id]
  if (!weak?.length) return []
  const all = testSteps(id, level + 1, 1)
  return weak.map((tag) => all.find((t) => t.tag === tag)?.step.title).filter((t): t is string => !!t).map(plainTitle)
}

export function SkillPage({ id }: { id: SkillId }) {
  const s = useStore((x) => x)
  const def = skillDef(id)
  const on = s.instrument
  const pale = isPale(s, id)
  const last = lastLevel(id, on)
  const focus = focusOf(s) === id
  const { level, points } = s.skills[id]
  const lock = lockOf(s, id)
  const full = isReady(s, id)
  const next = nextTopic(s, id)
  const weak = weakNames(s, id)
  const canDo = canTrain(s, id)
  const first = !!next && !full && (!canDo || points >= CAP_OPEN || isEnd(s, id))
  const train = () => (id === REPERTOIRE_OF[on] ? go({ name: 'piece', id: pickPiece(s).id }) : go({ name: 'train', id }))
  return (
    <div class="page skill">
      <Hero id={id} level={level} p={points / 100} locked={pale || (!!lock && !level)} top={<button type="button" class="btn ghost small hero-back" onClick={() => back({ name: 'skills' })}><Icon n="back" s={20} />Kompetenzen</button>}>
        <h1>{def.name}</h1>
        <p class="hero-s">{pale ? 'Kommt später' : <>{lock && !level ? 'Noch nicht offen' : `Stufe ${level}`}<span> · {ringText(s, id)}</span></>}</p>
        <p>{on === 'trumpet' && id === 'gehoer' ? 'Du erkennst, was klingt, ohne auf die Ventile zu schauen.' : def.text}</p>
        {weak.length > 0 && !full && <p class="muted">Im letzten Test fehlte noch: {listing(weak)}. Das kommt jetzt öfter dran.</p>}
        {!pale && <div class="row wrap">
          {full && <button type="button" class="btn primary" onClick={() => go({ name: 'test', id })}>Test starten</button>}
          {lock && <button type="button" class="btn primary" onClick={() => go({ name: 'skill', id: lock[0] })}>Zu {skillDef(lock[0]).name}</button>}
          {first && <button type="button" class="btn primary" onClick={() => go({ name: 'topic', id: next.id })}>Neues Thema</button>}
          {canDo && <button type="button" class={`btn${full || lock || first ? '' : ' primary'}`} onClick={train}>Jetzt üben</button>}
          {!lock && <button type="button" class="btn" aria-pressed={focus} onClick={() => store.set((x) => withFocus(x, focus ? null : id))}>{focus ? 'Schwerpunkt aufheben' : 'Als Schwerpunkt'}</button>}
        </div>}
      </Hero>
      <ol class="stages">{(pale ? def.can : def.can.slice(0, last)).map((can, i) => {
        const lv = i + 1
        const how = level >= lv ? 'done' : level + 1 === lv && !lock && !pale ? 'here' : 'later'
        const need = how === 'done' ? [] : (def.needs?.[lv] ?? []).filter(([o, n]) => s.skills[o].level < n)
        return (
          <li class={how}>
            <span class="stage-no num" aria-label={`Stufe ${lv}`}>{lv}</span>
            <div class="stage-t"><b>{can}</b>{need.length > 0 && <small>braucht {listing(need.map(stage))}</small>}{how === 'done' && <small class="sr">bestanden</small>}</div>
            <div class="topics">{topicsOf(id, lv, on).map((t) => <button type="button" class="topic" onClick={() => go({ name: 'topic', id: t.id })}><span>{t.title}</span><small>{topicState(s, t)}</small></button>)}</div>
            <div class="stage-s">{how === 'here' && points >= 1 && <Saite live style={{ width: `${Math.max(5, Math.min(100, points))}%` }} />}<Saite w={how === 'done' ? heft(lv) : 0} /></div>
          </li>
        )
      })}</ol>
      <p class="muted small">{on === 'trumpet' ? (pale ? 'Diese Kompetenz ist blass zu sehen, bis es Themen dafür gibt.' : hornOnly(id) ? 'Weitere Stufen kommen später.' : `Die Stufen ${last + 1} bis ${TOP} übst du am Klavier.`) : level > TOP ? `Du bist über Stufe ${TOP} hinaus: volles Material bei ${paceOf(level + 1)} % Tempo.` : `Nach Stufe ${TOP} geht es weiter: Das Material bleibt, das Tempo steigt mit jeder Stufe um 5 %.`}</p>
    </div>
  )
}

// ------------------------------------------------------------ Thema
export function TopicPage({ id, depth }: { id: string; depth?: 1 | 2 | 3 }) {
  const on = useStore((s) => s.instrument)
  const t = topicById(id, on)
  const rec = useStore((s) => s.topics[id])
  const early = useStore((s) => !!t && !topicDone(s, id) && (!isOpen(s, t.skill) || t.level > s.skills[t.skill].level + 1))
  const credit = useCredit(t?.skill ?? null)
  const [reads] = useState(() => on === 'trumpet' && store.get().trumpet.reads === true)
  if (!t) return null
  const steps = t.steps.filter((x) => !(reads && x.reading))
  const leave = () => back({ name: 'skill', id: t.skill })
  if (depth) return <TopicRun id={id} depths={[1, 2, 3].filter((d) => d <= depth)} reads={reads} onExit={leave} onFinish={(score) => { credit(score, [9, 14, 20][depth - 1]); leave() }} />
  const n = (d: number) => steps.filter((x) => (x.depth ?? 1) <= d).length
  return (
    <div class="page topicpage">
      <button type="button" class="btn ghost small mid-l" onClick={leave}><Icon n="back" s={20} />{skillDef(t.skill).name}, Stufe {t.level}</button>
      <header class="page-head"><div><h1>{t.title}</h1><p>{t.goal}</p></div>{rec && !rec.known && <Stars n={rec.stars} s={26} />}</header>
      <ol class="step-list">{steps.map((x) => <li><Saite w={(x.depth ?? 1) as Weight} /><span>{plainTitle(x.title)}</span></li>)}</ol>
      <div class="modes pickdepth">
        {([1, 2, 3] as const).map((d) => <button type="button" class="mode" onClick={() => go({ name: 'topic', id, depth: d })}><b>{n(d)}<small> Schritte</small></b><span>{DEPTH[d - 1]}</span><Saite w={d} /></button>)}
      </div>
      {early && <p class="muted small">Dieses Thema baut auf früheren auf. Du kannst es trotzdem jederzeit öffnen.</p>}
    </div>
  )
}

// ------------------------------------------------------------ Freies Üben
const roll = () => Math.floor(Math.random() * 1e6)
export function TrainPage({ id }: { id: SkillId }) {
  const [round, setRound] = useState(() => ({ seed: roll(), from: pct(store.get().skills[id].points) }))
  const [end, setEnd] = useState(false)
  const block = useMemo(() => trainBlock(store.get(), id, round.seed, 10), [round])
  const steps = useMemo(() => (block ? blockSteps(block, store.get().instrument) : []), [block])
  const points = useStore((s) => s.skills[id].points)
  const credit = useCredit(id)
  useEffect(() => { if (!block) go({ name: 'skill', id }, true) }, [])
  if (!block) return null
  const leave = () => back({ name: 'skill', id })
  if (end) return <TrainEnd id={id} from={round.from} onAgain={() => { setRound({ seed: roll(), from: pct(store.get().skills[id].points) }); setEnd(false) }} onDone={leave} />
  return <Runner key={round.seed} steps={steps} onExit={leave} onEnd={() => setEnd(true)} side={<span class="ring-now num" aria-label={`${skillDef(id).name}: ${pct(points)} Prozent`}>{skillDef(id).name} <b>{pct(points)} %</b></span>}
    onStep={(_, done) => { if (done && !done.skipped) credit(done.score, block.minutes / steps.length, true) }} />
}
function TrainEnd({ id, from, onAgain, onDone }: { id: SkillId; from: number; onAgain: () => void; onDone: () => void }) {
  usePlate()
  const s = useStore((x) => x)
  const { level, points } = s.skills[id]
  const full = isReady(s, id)
  useEffect(() => { chime(full ? 'win' : 'ok') }, [])
  return (
    <div class="page skill">
      <Hero id={id} level={level} p={points / 100}>
        <h1>{pct(points) > from ? `${from} → ${pct(points)} %` : `${pct(points)} %`}</h1>
        <p class="hero-s">{skillDef(id).name}, Stufe {level}<span> · {ringText(s, id)}</span></p>
        {!full && points >= CAP_OPEN && nextTopic(s, id) && <p>Voll wird der Kreis mit dem Thema „{nextTopic(s, id)!.title}“.</p>}
      </Hero>
      <Foot>
        <button type="button" class="btn" onClick={onDone}>Fertig</button>
        {full ? <button type="button" class="btn primary" onClick={() => go({ name: 'test', id }, true)}>Test starten</button>
          : points >= CAP_OPEN && nextTopic(s, id) ? <button type="button" class="btn primary" onClick={() => go({ name: 'topic', id: nextTopic(s, id)!.id }, true)}>Neues Thema</button>
            : <button type="button" class="btn primary" onClick={onAgain}>Weiter üben</button>}
      </Foot>
    </div>
  )
}

// ------------------------------------------------------------ Test
interface Outcome { ok: boolean; news: GameEvent[]; opened: SkillId[] }
/** Ergebnis eines Schritts; `task` ist der Name der Aufgabe, zu der er gehört */
interface Row extends TestScore { title: string; task: string }
export function TestPage({ id }: { id: SkillId }) {
  // Stand beim Öffnen: Nach dem Aufstieg soll hier weiter der alte Test stehen
  const [at] = useState(() => ({ level: store.get().skills[id].level + 1, ready: isReady(store.get(), id), seed: roll() }))
  const tasks = useMemo(() => testSteps(id, at.level, at.seed), [])
  const [i, setI] = useState(-1)
  const [scores, setScores] = useState<Row[]>([])
  const [used, setUsed] = useState<string[]>([])
  const [res, setRes] = useState<Outcome | null>(null)
  const [leave, setLeave] = useState(false)
  useMic(at.ready)
  useEffect(() => { if (!at.ready) go({ name: 'skill', id }, true) }, [])
  if (!at.ready) return null
  if (res) return <TestResult id={id} level={at.level} res={res} rows={scores} />
  if (i < 0) return <TestIntro id={id} level={at.level} steps={tasks.map((t) => t.step)} onStart={() => { setI(0); scrollTo(0, 0) }} />
  const next = (score: number | null) => {
    const list = score === null ? scores : [...scores, { tag: tasks[i].tag, score: Math.round(score), title: plainTitle(tasks[i].step.title), task: plainTitle(tasks.find((t) => t.tag === tasks[i].tag)!.step.title) }]
    setScores(list)
    scrollTo(0, 0)
    if (i + 1 < tasks.length) { setI(i + 1); return }
    const ids = skillsOf(store.get().instrument)
    const before = ids.filter((o) => isOpen(store.get(), o))
    let ok = false
    const news = hold(() => { ok = recordTest(id, list) })
    setRes({ ok, news, opened: ids.filter((o) => o !== id && isOpen(store.get(), o) && !before.includes(o)) })
  }
  return (
    <div class="lesson">
      <div class="lesson-bar">
        <button type="button" class="icon-btn" aria-label="Test abbrechen" onClick={() => setLeave(true)}><Icon n="x" /></button>
        <div class="dots" role="progressbar" aria-label="Aufgaben im Test" aria-valuemin={0} aria-valuemax={tasks.length} aria-valuenow={i + 1}>{tasks.map((_, k) => <i class={k < i ? 'done' : k === i ? 'on' : ''} />)}</div>
        <span class="ring-now">Test, <b>Stufe {at.level}</b></span>
      </div>
      <StepView key={i} step={tasks[i].step} onDone={next} exam={{ tries: id === 'blatt' ? 1 : 2, used, onPiece: (p) => setUsed([...used, p]) }} />
      {leave && (
        <Modal title="Test abbrechen?" onClose={() => setLeave(false)}>
          <p>Abbrechen zählt nicht als Versuch, der Kreis bleibt voll. Beim nächsten Mal beginnt der Test von vorn.</p>
          <div class="row wrap end"><button type="button" class="btn" onClick={() => back({ name: 'skill', id })}>Abbrechen</button><button type="button" class="btn primary" onClick={() => setLeave(false)}>Weitermachen</button></div>
        </Modal>
      )}
    </div>
  )
}

/** Aufgaben, die gespielt und ohne Mikrofon selbst eingeschätzt werden */
const played = (x: Step) => x.t === 'play' || x.t === 'tone' || x.t === 'hold' || x.t === 'pick' || (x.t === 'drill' && (x.kind === 'chords' || x.kind === 'dynamics'))
function TestIntro({ id, level, steps, onStart }: { id: SkillId; level: number; steps: Step[]; onStart: () => void }) {
  usePlate()
  const mic = useMic()
  const can = skillDef(id).can[Math.min(TOP, level) - 1]
  return (
    <div class="page skill">
      <Hero id={id} level={level - 1} p={1} top={<button type="button" class="btn ghost small hero-back" onClick={() => back({ name: 'skill', id })}><Icon n="back" s={20} />Später</button>}>
        <h1>{skillDef(id).name}, Stufe {level}</h1>
        <p class="hero-s">{can}{level > TOP ? <span> · bei {paceOf(level)} % Tempo</span> : ''}</p>
        <p>Bestanden mit {PASS} Punkten im Schnitt und keiner Aufgabe unter {FLOOR}. Reicht es nicht, geht der Kreis auf {AFTER_FAIL} % zurück und du übst gezielt weiter.</p>
        {mic !== 'on' && steps.some(played) && <p class="muted">Ohne Mikrofon schätzt du dein Spiel selbst ein.</p>}
      </Hero>
      <section><h2>{plural(steps.length, 'Aufgabe', 'Aufgaben')}, etwa {testMinutes(id, level)} Minuten</h2>
        <div class="rows two">{steps.map((x) => <Zeile title={plainTitle(x.title)} />)}</div></section>
      <Foot><button type="button" class="btn primary big" onClick={onStart}>Test beginnen<Icon n="next" s={24} /></button></Foot>
    </div>
  )
}

/** Woran es lag, wenn ein Test nicht gereicht hat */
export function whyNot(r: TestScore[], level: number): string {
  const n = PASS - average(r)
  return n > 0 ? `Für Stufe ${level} ${n === 1 ? 'fehlt' : 'fehlen'} im Schnitt ${plural(n, 'Punkt', 'Punkte')}.` : `Der Schnitt reicht, aber jede Aufgabe braucht mindestens ${FLOOR} Punkte.`
}

function TestResult({ id, level, res, rows }: { id: SkillId; level: number; res: Outcome; rows: Row[] }) {
  usePlate()
  // Die schwingende Saite legt sich als feste Windung an den Wirbel, das offene Horn als Rohr um den Knopf
  const [laid, setLaid] = useState(false)
  useEffect(() => {
    if (!res.ok) return
    const t = setTimeout(() => { setLaid(true); chime('win') }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900)
    return () => clearTimeout(t)
  }, [])
  const low = rows.filter((r) => r.score < PASS)
  const can = skillDef(id).can[Math.min(TOP, level) - 1]
  return (
    <div class="page skill">
      <Hero id={id} level={res.ok && laid ? level : level - 1} p={res.ok ? (laid ? 0 : 1) : AFTER_FAIL / 100}>
        <h1>{res.ok ? `Stufe ${level} geschafft` : 'Noch nicht ganz'}</h1>
        <p class="hero-s">{skillDef(id).name}<span> · {average(rows)} Punkte im Schnitt</span></p>
        <p>{res.ok ? can : `${whyNot(rows, level)} Der Kreis geht auf ${AFTER_FAIL} % zurück${low.length ? `, die nächsten Lektionen üben vor allem: ${listing([...new Set(low.map((r) => r.task))])}` : ''}.`}</p>
        {res.opened.length > 0 && <p>Neu offen: {listing(res.opened.map((o) => { const n = store.get().skills[o].level; return n ? `${skillDef(o).name} Stufe ${n + 1}` : skillDef(o).name }))}.</p>}
      </Hero>
      <ul class="scores">{rows.map((r) => <li><span>{r.title}</span><b class="num">{r.score}</b><div class="score"><Saite w={r.score >= PASS ? 2 : 1} style={{ width: `${Math.max(2, r.score)}%` }} /><i style={{ left: `${PASS}%` }} /></div></li>)}</ul>
      <News list={res.news} />
      <Foot>
        <button type="button" class={`btn${res.ok ? ' primary' : ''}`} onClick={() => back({ name: 'skill', id })}>Fertig</button>
        {!res.ok && <button type="button" class="btn primary" onClick={() => (id === REPERTOIRE_OF[store.get().instrument] ? go({ name: 'library' }, true) : go({ name: 'train', id }, true))}>Jetzt üben</button>}
      </Foot>
    </div>
  )
}
