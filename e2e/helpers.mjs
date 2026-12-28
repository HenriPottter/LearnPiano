/* Gemeinsames der Browsertests: Server, Browser, Spielstände, nachgebildetes Mikrofon, Bedienung. */
import { createRequire } from 'node:module'
import { preview } from 'vite'
import { lastLevel, SKILL_IDS, skillsOf, TOP, topicsFor, topicsOf } from '../src/content/skills.ts'
import { TRIAL } from '../src/content/trumpet.ts'
import { place } from '../src/state/migrate.ts'
import { DEFAULT_SETTINGS, initialState, runOf, withRun } from '../src/state/model.ts'
import { beginSession } from '../src/state/session.ts'

let pw
for (const from of [import.meta.url, '/usr/']) { try { pw = createRequire(from)('playwright'); break } catch { /* weiter suchen */ } }
if (!pw) { console.error('Playwright fehlt: npm i -D playwright && npx playwright install chromium'); process.exit(1) }

export const server = await preview({ preview: { port: 4177, strictPort: false }, logLevel: 'error' })
const URL_ = server.resolvedUrls.local[0]
export const browser = await pw.chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
export const DAY = 864e5
export const ok = (c, m) => { if (!c) throw new Error(m) }

// ------------------------------------------------------------ Spielstände
export const KEY = 'learnpiano-v3'
/** Stand vor der Trompete */
export const PIANO = 'learnpiano-v2'
export const OLD = 'learnpiano-v1'
export const base = { ...initialState(), onboarded: true, settings: { ...DEFAULT_SETTINGS, useMic: false } }
/** Trompete gewählt, Frage zum Notenlesen beantwortet; mit `step` läuft die erste Lektion schon */
export const horn = (reads = false, step = null, more = {}) => ({ ...base, instrument: 'trumpet', trumpet: { ...base.trumpet, reads, trial: step === null ? null : { step } }, ...more })
/** Trompete nach der Probelektion, ab hier plant die App; `topics` sind schon erledigt */
export const horned = (topics = [], more = {}) => horn(false, null, { topics: Object.fromEntries([TRIAL.id, ...topics].map((id) => [id, { done: Date.now() - DAY, depth: 3, stars: 3 }])), ...more })
export const listening = (s) => ({ ...s, settings: { ...s.settings, useMic: true } })
/** Stand nach den ersten Kapiteln des alten Lehrgangs */
export const at = (chapters, more = {}) => ({ ...place(base, chapters), ...more })
/** Alle Themen der laufenden Stufe erledigt, Kreis auf `points` */
export const near = (s, id, points = 100) => ({
  ...s,
  topics: { ...s.topics, ...Object.fromEntries(topicsOf(id, s.skills[id].level + 1, s.instrument).map((t) => [t.id, s.topics[t.id] ?? { done: Date.now(), depth: 3, stars: 3 }])) },
  skills: { ...s.skills, [id]: { ...s.skills[id], points } },
})
/** Alles offen, nur `id` steht auf `level` mit vollem Kreis */
export const ready = (id, level, on = 'piano') => ({
  ...(on === 'trumpet' ? horned() : base),
  topics: Object.fromEntries([TRIAL, ...topicsFor(on)].map((t) => [t.id, { done: 1, depth: 3, stars: 3 }])),
  skills: { ...base.skills, ...Object.fromEntries((on === 'trumpet' ? skillsOf(on) : SKILL_IDS).map((x) => [x, { level: x === id ? level : Math.min(TOP, lastLevel(x, on)), points: x === id ? 100 : 0, last: 0, tries: 0 }])) },
})
/** Lektion im letzten Abschnitt, in der schon jede Kompetenz etwas dazugewonnen hat */
export const ending = (s, mode) => {
  const r = runOf(beginSession(s, mode))
  const ids = [...new Set(r.blocks.flatMap((b) => (b.also ? [b.skill, b.also] : [b.skill])))]
  const heard = [[60, 'R'], [64, 'R'], [48, 'L'], [67, 'R'], [72, 'n']]
  return withRun(s, { ...r, index: r.blocks.length - 1, seconds: 900, mark: 900, gain: Object.fromEntries(ids.map((id, i) => [id, 9 + i * 6])), heard: Object.fromEntries(ids.map((id) => [id, heard])) })
}
/** Stand aus der Zeit des Lehrgangs: Kapitel 1 übersprungen, 2 und 3 erledigt */
export const v1 = (more = {}) => ({
  version: 1, onboarded: true, settings: { useMic: false }, skipped: ['u1'], xp: 1234,
  lessons: Object.fromEntries([['u2', 5], ['u3', 6]].flatMap(([u, n]) => Array.from({ length: n }, (_, i) => [`${u}-${i + 1}`, { done: Date.now() - 5 * DAY, depth: 2, stars: 3 }]))),
  sessions: [{ at: Date.now() - 5 * DAY, mode: 'standard', seconds: 1800, xp: 120 }], pieces: { entchen: { stars: 3, accuracy: 97, tempo: 100, plays: 4, last: Date.now() - 5 * DAY, due: '2099-01-01', interval: 4 } }, ...more,
})

// ------------------------------------------------------------ Browser
/** Lässt Uhren, Wartezeiten und Klangzeit `k`-mal so schnell laufen, damit Spielzeit nicht in Echtzeit vergeht */
function hurry(k) {
  const { setTimeout: later, setInterval: every } = window
  window.setTimeout = (f, ms = 0, ...a) => later(f, ms / k, ...a)
  window.setInterval = (f, ms = 0, ...a) => every(f, Math.max(4, ms / k), ...a)
  for (const o of [performance, Date]) { const now = o.now.bind(o); const t0 = now(); o.now = () => t0 + (now() - t0) * k }
  const clock = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime').get
  Object.defineProperty(BaseAudioContext.prototype, 'currentTime', { get() { return clock.call(this) * k } })
  for (const [o, names] of [[AudioScheduledSourceNode, ['start', 'stop']], [AudioBufferSourceNode, ['start']]]) for (const n of names) {
    const f = o.prototype[n]
    o.prototype[n] = function (t = 0, ...a) { return f.call(this, t / k, ...a) }
  }
}
/** Ersetzt nur das Aufnahmegerät: echte Klavieraufnahmen laufen durch dieselbe Erkennung wie am Tablet */
function pianoMic() {
  const ac = new AudioContext()
  const dest = ac.createMediaStreamDestination()
  const cache = new Map()
  const load = async (m) => { if (!cache.has(m)) cache.set(m, await ac.decodeAudioData(await (await fetch(`./${typeof m === 'number' ? `samples/${m}` : m}.mp3`)).arrayBuffer())); return cache.get(m) }
  const hiss = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate)
  const d = hiss.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.0012
  window.micAudio = new Set([ac])
  const n = ac.createBufferSource(); n.buffer = hiss; n.loop = true; n.connect(dest); n.start()
  // Jede Anfrage bekommt eine eigene Spur, die das System auch wieder wegnehmen kann
  let track
  window.asked = 0
  navigator.mediaDevices.getUserMedia = async () => {
    window.asked++
    if (window.refuse) throw new DOMException('Permission denied', 'NotAllowedError')
    track = dest.stream.getAudioTracks()[0].clone()
    return new MediaStream([track])
  }
  window.loseMic = () => { track.stop(); track.dispatchEvent(new Event('ended')) }
  window.piano = async (events) => {
    const near = (m) => 27 + Math.round((m - 27) / 3) * 3
    await Promise.all(events.map((e) => load(near(e.m))))
    const t0 = ac.currentTime + 0.05
    for (const e of events) {
      const s = ac.createBufferSource(); s.buffer = cache.get(near(e.m)); s.playbackRate.value = 2 ** ((e.m - near(e.m)) / 12)
      const g = ac.createGain(); g.gain.setValueAtTime(e.v ?? 0.5, t0 + e.t); g.gain.setTargetAtTime(0, t0 + e.t + e.d, 0.06)
      s.connect(g).connect(dest); s.start(t0 + e.t); s.stop(t0 + e.t + e.d + 0.5)
    }
  }
  /** Trompete: `m` ist der klingende Ton, `cents` verstimmt ihn, `gap` ist die Lücke bis zum nächsten Zungenstoß */
  window.horn = async (events) => {
    const HAVE = [53, 57, 60, 63, 67, 70, 74, 77, 81, 84]
    const near = (m) => HAVE.reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a))
    await Promise.all(events.map((e) => load(`trompete/${near(e.m)}`)))
    const t0 = ac.currentTime + 0.05
    for (const e of events) {
      const s = ac.createBufferSource(); s.buffer = cache.get(`trompete/${near(e.m)}`); s.playbackRate.value = 2 ** ((e.m - near(e.m) + (e.cents ?? 0) / 100) / 12)
      const g = ac.createGain(); g.gain.setValueAtTime(e.v ?? 0.5, t0 + e.t); g.gain.setTargetAtTime(0, t0 + e.t + e.d - (e.gap ?? 0.05), 0.012)
      s.connect(g).connect(dest); s.start(t0 + e.t, 0.02); s.stop(t0 + e.t + e.d + 0.1)
    }
  }
}
/** Verbundene AirPods: Das Gerät gibt von sich aus deren Mikrofon heraus, und das lässt vom Klavier fast nichts übrig */
function pods() {
  const plain = navigator.mediaDevices.getUserMedia
  const list = [{ deviceId: 'pods', kind: 'audioinput', label: 'AirPods Pro von Kim' }, { deviceId: 'ipad', kind: 'audioinput', label: 'iPad-Mikrofon' }]
  const ac = new AudioContext()
  window.used = []
  window.plugged = true
  navigator.mediaDevices.enumerateDevices = async () => (window.plugged ? list : list.slice(1))
  window.plug = (on) => { window.plugged = on; navigator.mediaDevices.dispatchEvent(new Event('devicechange')) }
  navigator.mediaDevices.getUserMedia = async (want) => {
    const id = want.audio.deviceId?.exact ?? (window.plugged ? 'pods' : 'ipad')
    window.used.push(id)
    let track = (await plain()).getAudioTracks()[0]
    if (id === 'pods') {
      const weak = ac.createGain(); weak.gain.value = 0.004
      const out = ac.createMediaStreamDestination()
      ac.createMediaStreamSource(new MediaStream([track])).connect(weak).connect(out)
      track = out.stream.getAudioTracks()[0]
    }
    Object.defineProperty(track, 'label', { value: list.find((d) => d.deviceId === id).label })
    return new MediaStream([track])
  }
}
/** Ton-Ausgabe im niedrigen Takt eines Headsets */
function lowRate(rate) {
  const Plain = window.AudioContext
  window.AudioContext = class extends Plain { constructor(o = {}) { super({ ...o, sampleRate: rate }) } }
}
export async function open(state, route, { headset = false, rate = 0, mic = false, size = [1180, 820], ctx = {}, speed = 1, key = KEY } = {}) {
  const c = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true, ...ctx })
  await c.addInitScript(([key, state, route]) => {
    if (sessionStorage.seeded) return
    sessionStorage.seeded = '1'
    if (state) localStorage.setItem(key, JSON.stringify(state))
    if (route) history.replaceState({ route }, '')
  }, [key, state, route])
  if (speed > 1) await c.addInitScript(hurry, speed)
  if (rate) await c.addInitScript(lowRate, rate)
  if (mic) await c.addInitScript(pianoMic)
  if (headset) await c.addInitScript(pods)
  const p = await c.newPage()
  p.errs = []
  p.on('pageerror', (e) => p.errs.push(e.message))
  p.on('console', (m) => { if (m.type() === 'error') p.errs.push(m.text()) })
  await p.goto(URL_)
  await p.waitForSelector('main')
  return p
}
export const close = async (p) => { if (p.errs.length) throw new Error('Fehler in der Konsole: ' + p.errs.join(' | ')); await p.context().close() }
export const visit = (p, route) => p.evaluate((route) => { history.pushState({ route }, ''); dispatchEvent(new PopStateEvent('popstate', { state: { route } })) }, route)
export const state = (p) => p.evaluate((k) => new Promise((r) => setTimeout(() => r(JSON.parse(localStorage.getItem(k))), 350)), KEY)
export const click = (p, name, o = {}) => p.getByRole('button', { name, ...o }).first().click({ timeout: 6000 })
export const title = (p, name) => p.getByRole('heading', { name }).first().waitFor({ timeout: 8000 })
export const noOverflow = async (p, where) => { const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(o <= 0, `${where}: ${o}px zu breit`) }
export const pct = (points) => Math.floor(points + 1e-4)

/** Welcher Griff im Griff-Trainer gefragt ist: abgelesen am Tonnamen, an den Fingern oder an der Lage der Note. Läuft im Browser. */
export const asked = (p) => p.evaluate(wanted)
function wanted() {
  const GRIP = { C: '', D: '13', E: '12', F: '1', G: '' }
  const word = document.querySelector('.drill > .ton b')?.textContent.trim()
  if (word !== undefined) return GRIP[word] ?? (/^(Alle|Kein)/.test(word) ? (/^Alle/.test(word) ? '123' : '') : ['1', '2', '3'].filter((v, i) => word.includes(v) || word.includes(['Zeige', 'Mittel', 'Ring'][i])).join(''))
  const svg = document.querySelector('.drill > .note-card svg')
  if (!svg) return null
  const low = [...svg.querySelectorAll('.vf-stave > path')].slice(0, 5).map((e) => e.getBoundingClientRect().top)
  const head = svg.querySelector('.vf-notehead').getBoundingClientRect()
  // Halbe Linienabstände über der untersten Linie: C liegt zwei darunter, E genau darauf
  return GRIP['CDEFG'[Math.round((low[4] - head.top - head.height / 2) / ((low[4] - low[0]) / 8)) + 2]]
}
/** Bedient den gerade sichtbaren Schritt so, wie es jemand ohne Mikrofon täte. `rate` 1 bis 3 ist die Selbsteinschätzung.
    Ist `stop` schon da, tippt er nichts mehr an, sonst wäre ein eben fertiges Ergebnis gleich wieder weg. */
export async function act(p, rate = 3, stop = null) {
  const grip = (await p.locator('.drill > .tromp button').count()) ? await asked(p) : null
  const n = await p.evaluate(([rate, grip, stop]) => {
    if (stop && document.querySelector(stop)) return 'warte'
    const vis = (e) => !!e && e.offsetParent !== null && !e.disabled
    const $ = (q) => [...document.querySelectorAll(`main ${q}`)].find(vis)
    const by = (re) => [...document.querySelectorAll('main button')].find((b) => vis(b) && re.test(b.textContent.trim()))
    const tap = (b, w) => { b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); b.click(); return w }
    const res = document.querySelector('.result')
    if (res) { const b = res.querySelector(`.card-btn:nth-child(${rate})`) ?? [...res.querySelectorAll('.btn.primary')].pop(); return b ? tap(b, 'ergebnis') : 'warte' }
    const end = by(/^Sitzt, weitergehen/) ?? $('.finished .btn.primary') ?? by(/^Verstanden, weiter/)
    if (end) return tap(end, 'weiter')
    if (document.querySelector('.exam')) { const b = by(/^(Vorspielen|Noch einmal)/); return b ? tap(b, 'vorspielen') : 'warte' }
    if (document.querySelector('.practice')) { const b = by(/^Ich bin bereit/); return b ? tap(b, 'bereit') : 'warte' }
    const row = $('.quiz .zeile') ?? $('.tick:not(.on)')
    if (row) return tap(row, 'wählen')
    const pad = document.querySelector('.pad')
    if (pad) {
      if (pad.classList.contains('live')) return Math.random() < 0.5 ? tap(pad, 'klopfen') : 'warte'
      const b = by(/^Weiter/) ?? by(/^Klopfen/)
      return b ? tap(b, 'rhythmus') : 'warte'
    }
    if (document.querySelector('.touch')) return tap(by([, /^Kaum/, /^Etwas/, /^Deutlich/][rate]) ?? by(/^(Nächste|Weiter)/), 'anschlag')
    const chord = by(/^Ja, richtig/) ?? by(/^Gegriffen/)
    if (chord) return tap(chord, 'akkord')
    if (document.querySelector('.jam')) { const b = by(/^Weiter/) ?? by(/^Begleitung starten/); return b ? tap(b, 'begleitung') : 'warte' }
    // Trompete: Führung durch Atmen, Summen und lange Töne, Ansetzen selbst zählen
    const horn = by(/^Los$/) ?? by(/^Der Ton war da$/)
    if (horn) return tap(horn, 'blasen')
    const next = by(/^(Weiter|Alles geschafft)$/)
    if (next) return tap(next, 'weiter')
    if (grip !== null) {
      // Ein Ventil je Schritt, damit die Ansicht dazwischen nachkommt
      const v = [...document.querySelectorAll('.tromp button')].find((b, i) => grip.includes(String(i + 1)) !== (b.getAttribute('aria-pressed') === 'true'))
      if (v && !v.closest('.ok, .no')) { v.click(); return 'ventil' }
      const b = by(/^Fertig$/)
      return b ? tap(b, 'griff') : 'warte'
    }
    const pick = $('.answer') ?? $('.ear-play')
    if (pick) return tap(pick, 'antwort')
    if (document.querySelector('.note-card') && $('.keys')) { const ks = [...document.querySelectorAll('.keys .key')]; return tap(document.querySelector('.key.next') ?? ks[Math.floor(Math.random() * ks.length)], 'note') }
    return 'nichts'
  }, [rate, grip, stop])
  await p.waitForTimeout(n === 'warte' || n === 'nichts' ? 25 : 8)
  return n
}
/** Schritte bedienen, bis `sel` auftaucht */
export async function until(p, sel, { rate, secs = 60 } = {}) {
  const end = Date.now() + secs * 1000
  let last = ''
  while (Date.now() < end) {
    if (await p.locator(sel).count()) return
    last = await act(p, rate, sel)
  }
  throw new Error(`${sel} nicht erreicht, zuletzt „${last}“ bei „${await p.locator('h1').first().innerText().catch(() => '?')}“`)
}

/** Der Notenflug muss genau beim gutgeschriebenen Stand enden, und nichts darf sich überdecken */
export async function endOfFlight(p, where) {
  await p.locator('.finale-go .big').waitFor({ timeout: 15000 })
  const s = await state(p)
  const seen = await p.evaluate(() => {
    const box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round) }
    return { w: innerWidth, h: innerHeight, go: box(document.querySelector('.finale-go')), li: [...document.querySelectorAll('.finale li')].map((e) => ({ id: e.dataset.skill, now: +e.querySelector('.num').textContent.match(/(\d+) %$/)[1], box: box(e), test: !!e.querySelector('button') })) }
  })
  ok(seen.li.length > 0, `${where}: keine Kompetenz im Notenflug`)
  const hit = (a, b) => a[0] < b[2] - 1 && b[0] < a[2] - 1 && a[1] < b[3] - 1 && b[1] < a[3] - 1
  seen.li.forEach((x, i) => {
    ok(x.now === pct(s.skills[x.id].points), `${where}: ${x.id} zeigt ${x.now} statt ${s.skills[x.id].points}`)
    ok(x.test === (s.skills[x.id].points >= 100), `${where}: ${x.id} Testknopf passt nicht zum Kreis`)
    ok(x.box[0] >= 0 && x.box[1] >= 0 && x.box[2] <= seen.w && x.box[3] <= seen.h, `${where}: ${x.id} ragt hinaus (${x.box})`)
    ok(!hit(x.box, seen.go), `${where}: ${x.id} liegt auf dem Weiter-Knopf`)
    seen.li.slice(i + 1).forEach((y) => ok(!hit(x.box, y.box), `${where}: ${x.id} und ${y.id} überdecken sich`))
  })
  return { s, li: seen.li }
}
