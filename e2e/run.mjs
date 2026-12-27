/* Durchgehende Tests im echten Browser gegen die gebaute App (vorher: npm run build).
   Aufruf: node e2e/run.mjs [Teile der Testnamen], zum Beispiel: node e2e/run.mjs Themen "Tests aller"
   Mit --kurz erscheinen nur fehlgeschlagene Tests und die Summe.
   Braucht Node ab 22.18, weil Spielstände mit dem Code der App selbst gebaut werden. */
import { createRequire } from 'node:module'
import { preview } from 'vite'
import { SKILL_IDS, skillDef, TOP, TOPICS, topicsOf } from '../src/content/skills.ts'
import { place } from '../src/state/migrate.ts'
import { DEFAULT_SETTINGS, initialState } from '../src/state/model.ts'
import { beginSession, buildSession } from '../src/state/session.ts'
import { readFileSync } from 'node:fs'

let pw
for (const from of [import.meta.url, '/usr/']) { try { pw = createRequire(from)('playwright'); break } catch { /* weiter suchen */ } }
if (!pw) { console.error('Playwright fehlt: npm i -D playwright && npx playwright install chromium'); process.exit(1) }

const server = await preview({ preview: { port: 4177, strictPort: false }, logLevel: 'error' })
const URL_ = server.resolvedUrls.local[0]
const browser = await pw.chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
const DAY = 864e5
const ok = (c, m) => { if (!c) throw new Error(m) }

// ------------------------------------------------------------ Spielstände
const KEY = 'learnpiano-v2'
const OLD = 'learnpiano-v1'
const base = { ...initialState(), onboarded: true, settings: { ...DEFAULT_SETTINGS, useMic: false } }
const listening = (s) => ({ ...s, settings: { ...s.settings, useMic: true } })
/** Stand nach den ersten Kapiteln des alten Lehrgangs */
const at = (chapters, more = {}) => ({ ...place(base, chapters), ...more })
/** Alle Themen der laufenden Stufe erledigt, Kreis auf `points` */
const near = (s, id, points = 100) => ({
  ...s,
  topics: { ...s.topics, ...Object.fromEntries(topicsOf(id, s.skills[id].level + 1).map((t) => [t.id, s.topics[t.id] ?? { done: Date.now(), depth: 3, stars: 3 }])) },
  skills: { ...s.skills, [id]: { ...s.skills[id], points } },
})
/** Alles offen, nur `id` steht auf `level` mit vollem Kreis */
const ready = (id, level) => ({ ...base, topics: Object.fromEntries(TOPICS.map((t) => [t.id, { done: 1, depth: 3, stars: 3 }])), skills: Object.fromEntries(SKILL_IDS.map((x) => [x, { level: x === id ? level : TOP, points: x === id ? 100 : 0, last: 0, tries: 0 }])) })
/** Lektion im letzten Abschnitt, in der schon jede Kompetenz etwas dazugewonnen hat */
const ending = (s, mode) => {
  const r = beginSession(s, mode).running
  const ids = [...new Set(r.blocks.flatMap((b) => (b.also ? [b.skill, b.also] : [b.skill])))]
  const heard = [[60, 'R'], [64, 'R'], [48, 'L'], [67, 'R'], [72, 'n']]
  return { ...s, running: { ...r, index: r.blocks.length - 1, seconds: 900, mark: 900, gain: Object.fromEntries(ids.map((id, i) => [id, 9 + i * 6])), heard: Object.fromEntries(ids.map((id) => [id, heard])) } }
}
/** Stand aus der Zeit des Lehrgangs: Kapitel 1 übersprungen, 2 und 3 erledigt */
const v1 = (more = {}) => ({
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
  const load = async (m) => { if (!cache.has(m)) cache.set(m, await ac.decodeAudioData(await (await fetch(`./samples/${m}.mp3`)).arrayBuffer())); return cache.get(m) }
  const hiss = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate)
  const d = hiss.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.0012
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
async function open(state, route, { headset = false, rate = 0, mic = false, size = [1180, 820], ctx = {}, speed = 1, key = KEY } = {}) {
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
const close = async (p) => { if (p.errs.length) throw new Error('Fehler in der Konsole: ' + p.errs.join(' | ')); await p.context().close() }
const visit = (p, route) => p.evaluate((route) => { history.pushState({ route }, ''); dispatchEvent(new PopStateEvent('popstate', { state: { route } })) }, route)
const state = (p) => p.evaluate((k) => new Promise((r) => setTimeout(() => r(JSON.parse(localStorage.getItem(k))), 350)), KEY)
const click = (p, name, o = {}) => p.getByRole('button', { name, ...o }).first().click({ timeout: 6000 })
const title = (p, name) => p.getByRole('heading', { name }).first().waitFor({ timeout: 8000 })
const noOverflow = async (p, where) => { const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(o <= 0, `${where}: ${o}px zu breit`) }
const pct = (points) => Math.floor(points + 1e-4)

/** Bedient den gerade sichtbaren Schritt so, wie es jemand ohne Mikrofon täte. `rate` 1 bis 3 ist die Selbsteinschätzung. */
async function act(p, rate = 3) {
  const n = await p.evaluate((rate) => {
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
    const next = by(/^(Weiter|Alles geschafft)$/)
    if (next) return tap(next, 'weiter')
    const pick = $('.answer') ?? $('.ear-play')
    if (pick) return tap(pick, 'antwort')
    if (document.querySelector('.note-card')) { const ks = [...document.querySelectorAll('.keys .key')]; return tap(document.querySelector('.key.next') ?? ks[Math.floor(Math.random() * ks.length)], 'note') }
    return 'nichts'
  }, rate)
  await p.waitForTimeout(n === 'warte' || n === 'nichts' ? 25 : 8)
  return n
}
/** Schritte bedienen, bis `sel` auftaucht */
async function until(p, sel, { rate, secs = 60 } = {}) {
  const end = Date.now() + secs * 1000
  let last = ''
  while (Date.now() < end) {
    if (await p.locator(sel).count()) return
    last = await act(p, rate)
  }
  throw new Error(`${sel} nicht erreicht, zuletzt „${last}“ bei „${await p.locator('h1').first().innerText().catch(() => '?')}“`)
}

/** Der Notenflug muss genau beim gutgeschriebenen Stand enden, und nichts darf sich überdecken */
async function endOfFlight(p, where) {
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

// ------------------------------------------------------------ Tests
const VIEWS = [
  ...['home', 'skills', 'library', 'training', 'progress', 'settings', 'mic', 'placement'].map((name) => ({ name })),
  ...['noten', 'begleiten', 'repertoire', 'impro'].map((id) => ({ name: 'skill', id })), { name: 'topic', id: 'u4-1' }, { name: 'topic', id: 'u4-1', depth: 2 }, { name: 'piece', id: 'chopin-7' },
  ...['technik', 'gehoer', 'rhythmus', 'akkorde'].map((id) => ({ name: 'train', id })), { name: 'test', id: 'noten' },
  ...['notes', 'rhythm', 'chords', 'ear', 'scales', 'sight', 'metronome', 'lexicon', 'free', 'jam'].map((id) => ({ name: 'tool', id })), { name: 'tool', id: 'jam', arg: 'blues' },
]
const SIZES = [[1180, 820], [1024, 768], [820, 1180], [390, 844], [800, 480]]

const tests = {
  async 'Einrichtung ohne Mikrofon führt zur Startseite'() {
    const p = await open(null, null)
    await click(p, 'Einrichten'); await click(p, 'Weiter'); await click(p, 'Ohne Mikrofon üben')
    await click(p, 'Einstufung starten')
    // Runde 1 richtig, Runde 2 abbrechen
    await click(p, 'G', { exact: true }); await click(p, 'Zwei'); await click(p, '1', { exact: true })
    await p.waitForSelector('.example .sheet svg')
    await click(p, 'Sicher und flüssig')
    for (let i = 0; i < 3; i++) await click(p, 'Weiß ich nicht')
    await click(p, 'Zu schwer')
    await title(p, 'Das kannst du schon')
    ok((await p.locator('.starts').innerText()).includes('Rhythmus'), 'Rhythmus fehlt in der Übersicht')
    await click(p, /Los geht/)
    await title(p, 'Höher, tiefer, Schritt, Sprung')
    const s = await state(p)
    ok(s.onboarded && s.settings.useMic === false && s.topics['u1-1'].known && !s.topics['u2-1'], 'Themen falsch: ' + JSON.stringify(s.topics))
    ok(s.skills.rhythmus.level === 1 && s.skills.repertoire.level === 1 && s.skills.akkorde.level === 0, 'Stufen falsch: ' + JSON.stringify(s.skills))
    return p
  },
  async 'Einrichtung ganz von vorn'() {
    const p = await open(null, null)
    await click(p, 'Einrichten'); await click(p, 'Weiter'); await click(p, 'Ohne Mikrofon üben')
    await click(p, 'Ganz von vorn beginnen'); await title(p, 'Du beginnst ganz von vorn'); await click(p, /Los geht/)
    await p.getByRole('button', { name: 'Lektion starten' }).waitFor()
    const s = await state(p)
    ok(SKILL_IDS.every((id) => s.skills[id].level === 0) && !Object.keys(s.topics).length, 'nicht leer')
    return p
  },

  async 'Mikrofon: Einrichtung misst Raum, Stimmung und Probe'() {
    const p = await open(null, null, { mic: true })
    await click(p, 'Einrichten'); await click(p, 'Weiter'); await click(p, 'Mikrofon erlauben')
    await p.getByText('Spiel das eingestrichene A').waitFor({ timeout: 9000 })
    await p.evaluate(() => window.piano([{ m: 69, t: 0.2, d: 3 }]))
    await p.getByText('Kurze Probe').waitFor({ timeout: 9000 })
    await p.waitForTimeout(1200)
    await p.evaluate(() => window.piano([60, 62, 64, 65, 67].map((m, i) => ({ m, t: 0.2 + i * 0.6, d: 0.55 }))))
    await p.getByText('Ich höre dich gut').waitFor({ timeout: 9000 })
    const s = await state(p)
    ok(Math.abs(s.settings.a4 - 440) <= 2, `Stimmung ${s.settings.a4}`)
    ok(s.settings.gate < -45, `Schwelle ${s.settings.gate}`)
    return p
  },
  async 'Mikrofon: Üben mit beiden Händen'() {
    const p = await open(listening(base), { name: 'piece', id: 'haenschen-2' }, { mic: true })
    await p.waitForSelector('.mic-chip.on'); await p.waitForSelector('.now')
    const ev = await p.evaluate(async () => {
      const seq = window.__score(); const spq = 0.62
      const e = seq.map((n) => ({ m: n.midi, t: 0.5 + (n.start / 960) * spq, d: Math.min(1.6, (n.dur / 960) * spq * 0.95), v: n.hand === 'R' ? 0.55 : 0.4 }))
      await window.piano(e); return e[e.length - 1].t
    })
    await p.locator('.result').waitFor({ timeout: (ev + 5) * 1000 })
    const t = await p.locator('.result').innerText()
    const st = await p.locator('.result .stars .on').count()
    ok(st >= 2, `nur ${st} Sterne: ${t}`)
    return p
  },
  async 'Mikrofon: falsche Töne schalten nicht weiter'() {
    const p = await open(listening(base), { name: 'piece', id: 'entchen' }, { mic: true })
    await p.waitForSelector('.mic-chip.on'); await p.waitForSelector('.now')
    const first = await p.locator('.now').innerText()
    await p.evaluate(() => window.piano([{ m: 66, t: 0.3, d: 0.5 }, { m: 70, t: 1, d: 0.5 }]))
    await p.locator('.key.bad').first().waitFor({ timeout: 4000 })
    await p.waitForTimeout(1500)
    ok((await p.locator('.now').innerText()) === first, 'ist weitergesprungen')
    return p
  },
  async 'Mikrofon: ein gehaltener Ton zählt nur einmal'() {
    // Die Ode beginnt mit zweimal E
    const p = await open(listening(base), { name: 'piece', id: 'ode-rh' }, { mic: true })
    await p.waitForSelector('.mic-chip.on'); await p.waitForSelector('.now')
    const hits = () => p.locator('.m-hit').count()
    await p.evaluate(() => window.piano([{ m: 64, t: 0.3, d: 3 }]))
    await p.waitForTimeout(3600)
    ok((await hits()) === 1, `ein Anschlag, ${await hits()} Noten gezählt`)
    await p.evaluate(() => window.piano([{ m: 64, t: 0.2, d: 0.5 }]))
    await p.waitForTimeout(1200)
    ok((await hits()) === 2, `zweiter Anschlag, ${await hits()} Noten gezählt`)
    return p
  },
  async 'Mikrofon: mit AirPods hört das eingebaute zu'() {
    const own = await open({ ...listening(base), settings: { ...listening(base).settings, micFrom: 'system' } }, { name: 'piece', id: 'ode-rh' }, { mic: true, headset: true })
    await own.locator('.toast', { hasText: 'AirPods hören zu' }).waitFor({ timeout: 5000 }); await close(own)
    const p = await open(listening(base), { name: 'piece', id: 'ode-rh' }, { mic: true, headset: true })
    const chip = (t) => p.locator('.mic-chip', { hasText: t }).waitFor({ timeout: 5000 })
    const hits = async () => { await p.evaluate(() => window.piano([{ m: 64, t: 0.3, d: 0.5 }])); await p.waitForTimeout(1600); return p.locator('.m-hit').count() }
    await chip('iPad hört zu'); await p.waitForSelector('.now')
    ok((await hits()) === 1, 'eingebautes Mikrofon: Ton nicht erkannt')
    ok(!(await p.locator('.mic-chip.warn, .toast').count()), 'Warnung ohne Grund')
    // Auf Wunsch die AirPods: Warnung, kein Klavier, und der Weg zurück
    await visit(p, { name: 'settings' }); await p.getByRole('button', { name: 'Wahl des Geräts' }).click()
    await p.getByText('AirPods Pro von Kim').waitFor()
    ok(!(await p.locator('.toast').count()), 'Meldung doppelt zur Erklärung')
    await noOverflow(p, 'Einstellungen mit AirPods')
    await visit(p, { name: 'piece', id: 'ode-rh' }); await p.waitForSelector('.mic-chip.warn'); await chip('AirPods hören zu'); await p.waitForSelector('.now')
    ok((await hits()) === 0, 'die nachgestellten AirPods lassen das Klavier durch')
    await p.locator('.mic-chip').click(); await click(p, 'Eingebautes Mikrofon nehmen'); await p.getByText('iPad-Mikrofon').waitFor(); await p.keyboard.press('Escape')
    await chip('iPad hört zu')
    ok((await hits()) === 1, 'nach dem Umschalten: Ton nicht erkannt')
    // Absetzen und wieder aufsetzen mitten in der Übung
    await p.evaluate(() => window.plug(false)); await p.waitForTimeout(1200)
    const n = await p.evaluate(() => window.used.length)
    await p.evaluate(() => window.plug(true)); await p.waitForFunction((n) => window.used.length > n, n, { timeout: 4000 }); await chip('iPad hört zu')
    ok((await p.evaluate(() => window.used.at(-1))) === 'ipad', 'nach dem Aufsetzen hört das falsche Mikrofon zu')
    ok((await hits()) === 2, 'nach dem Aufsetzen: Ton nicht erkannt')
    ok((await state(p)).settings.micFrom === 'builtin', 'Einstellung falsch')
    return p
  },
  async 'Mikrofon: Wiederholungen auch in Headset-Qualität'() {
    const p = await open(listening(base), { name: 'piece', id: 'ode-rh' }, { mic: true, rate: 16000 })
    await p.waitForSelector('.mic-chip.on'); await p.waitForSelector('.now')
    // Die Ode beginnt mit E E F G G F
    await p.evaluate(() => window.piano([64, 64, 65, 67, 67, 65].map((m, i) => ({ m, t: 0.4 + i * 0.45, d: 0.4 }))))
    await p.waitForTimeout(3800)
    const [hit, miss] = [await p.locator('.m-hit').count(), await p.locator('.m-miss').count()]
    ok(hit === 6 && miss === 0, `6 Töne gespielt, ${hit} gezählt, ${miss} falsch`)
    return p
  },
  async 'Mikrofon: kommt nach Verlust und nach einem Nein zurück'() {
    const p = await open(listening(base), { name: 'piece', id: 'ode-rh' }, { mic: true })
    await p.waitForSelector('.mic-chip.on')
    const hears = async (where) => { await p.waitForTimeout(500); await p.evaluate(() => window.piano([{ m: 64, t: 0.3, d: 0.5 }])); await p.locator('.m-hit').first().waitFor({ timeout: 4000 }).catch(() => { throw new Error(`${where}: hört nichts`) }) }
    // Das System nimmt der App das Mikrofon weg, etwa nach langem Abspielen
    // Gleich nach dem Start holt es der nächste Fingertipp zurück, später kommt es von selbst wieder
    await p.evaluate(() => window.loseMic()); await p.locator('.mic-chip:not(.on)').waitFor()
    await p.locator('.step-title').click(); await p.waitForSelector('.mic-chip.on'); ok(await p.evaluate(() => window.asked) === 2, 'Tipp fragt nicht neu an'); await hears('nach dem Fingertipp')
    await p.waitForTimeout(8000)
    await p.evaluate(() => window.loseMic()); await p.waitForFunction(() => window.asked === 3, null, { timeout: 4000 }); await p.waitForSelector('.mic-chip.on')
    // Einmal abgelehnt: aus der Übung heraus erneut fragen
    await p.evaluate(() => { window.refuse = true; window.loseMic() }); await p.locator('.mic-chip:not(.on)').waitFor()
    await p.locator('.mic-chip').click(); await p.getByRole('button', { name: 'Zugriff erneut anfragen' }).waitFor(); await p.evaluate(() => { window.refuse = false })
    await click(p, 'Zugriff erneut anfragen'); await p.waitForSelector('.mic-chip.on')
    return p
  },
  async 'Mikrofon: im Tempo gespielt und bewertet'() {
    const p = await open(listening(at(1)), { name: 'piece', id: 'ode-rh' }, { mic: true })
    await p.waitForSelector('.mic-chip.on')
    await click(p, 'Im Tempo spielen')
    await inTime(p, 6)
    const t = (await p.locator('.result').innerText()).replace(/\n/g, ' ')
    const s = await state(p)
    ok(s.pieces['ode-rh']?.stars === 3 && s.pieces['ode-rh'].tempo === 100, t)
    ok(s.skills.repertoire.points > at(1).skills.repertoire.points, 'Kreis nicht gefüllt')
    return p
  },
  async 'Mikrofon: Test mit Vorspielen bestanden'() {
    const p = await open(listening(ready('technik', 0)), { name: 'test', id: 'technik' }, { mic: true })
    await click(p, 'Test beginnen')
    for (let i = 0; i < 2; i++) {
      await p.waitForSelector('.exam .mic-chip.on'); await p.waitForSelector('.sheet svg')
      await inTime(p, 6)
      const t = await p.locator('.result h3').innerText()
      ok(+t.split(' ')[0] >= 80, `Aufgabe ${i + 1}: ${t}`)
      await p.locator('.result .btn.primary').click()
    }
    await title(p, 'Stufe 1 geschafft')
    ok((await state(p)).skills.technik.level === 1, 'nicht aufgestiegen')
    return p
  },
  async 'Mikrofon: leise und laut werden unterschieden'() {
    const p = await open(listening(ready('ausdruck', 0)), { name: 'test', id: 'ausdruck' }, { mic: true })
    await click(p, 'Test beginnen')
    /** Fünf Töne je Lautstärke spielen und die Punkte der Runde lesen */
    const round = async (vol) => {
      await p.waitForSelector('.mic-chip.on'); await p.waitForTimeout(700)
      await p.evaluate((vol) => window.piano(vol.map((v, i) => ({ m: [60, 62, 64, 65, 67][i % 5], t: 0.2 + i * 0.6, d: 0.4, v }))), vol)
      await p.locator('.feedback', { hasText: 'von 100' }).waitFor({ timeout: 12000 })
      const t = await p.locator('.feedback').innerText()
      await p.getByRole('button', { name: /Nächste Runde|Weiter/ }).first().click()
      return +t.split(' ')[0]
    }
    const five = (v) => Array(5).fill(v)
    await title(p, 'Laut gegen leise')
    const far = await round([...five(0.1), ...five(0.8)])
    const same = await round([...five(0.4), ...five(0.4)])
    ok(far >= 80 && same <= 40, `deutlich ${far}, gleich ${same}`)
    return p
  },
  async 'Mikrofon: Akkorde im Test'() {
    const p = await open(listening(ready('akkorde', 0)), { name: 'test', id: 'akkorde' }, { mic: true })
    await click(p, 'Test beginnen'); await click(p, 'Los')
    await p.waitForSelector('.mic-chip.on'); await p.waitForTimeout(600)
    const total = +(await p.locator('.drill-top .num').innerText()).split('/')[1]
    for (let i = 0; i < total; i++) {
      await p.locator('.drill-top .num', { hasText: `${i + 1}/${total}` }).waitFor({ timeout: 14000 })
      const name = await p.locator('.chord-stage b').innerText()
      const root = { C: 48, D: 50, E: 52, F: 53, G: 55, A: 57, H: 59 }[name[0]]
      ok(root, `unbekannter Akkord ${name}`)
      await p.evaluate(([r, minor]) => window.piano([0, minor ? 3 : 4, 7].map((x) => ({ m: r + 12 + x, t: 0.25, d: 0.9, v: 0.5 }))), [root, /m$/.test(name)])
    }
    await p.locator('.finished h2').waitFor({ timeout: 14000 })
    const t = await p.locator('.finished h2').innerText()
    ok(+t.split(' ')[0] >= total * 0.8, t)
    return p
  },

  async 'Express-Lektion ohne Mikrofon von Anfang bis Ende'() {
    const p = await open(at(1), { name: 'home' }, { speed: 20 })
    await p.getByRole('radio', { name: /Express/ }).click(); await click(p, 'Lektion starten')
    await until(p, '.finale')
    const { s, li } = await endOfFlight(p, 'Express')
    ok(s.sessions.length === 1 && s.sessions[0].mode === 'express' && s.running === null && s.topics['gehoer-1'].depth === 1, JSON.stringify(s.sessions))
    ok(li.some((x) => x.id === 'gehoer') && s.skills.gehoer.points > 0, 'Gehör hat nichts dazugewonnen')
    ok(s.xp > 30, 'keine Punkte')
    await click(p, 'Weiter'); await title(p, 'Lektion abgeschlossen'); await click(p, 'Fertig')
    await p.getByRole('button', { name: 'Lektion starten' }).waitFor()
    return p
  },
  async 'Standard-Lektion mit Schwerpunkt füllt den Kreis und führt zum Test'() {
    const p = await open(near({ ...at(2), focus: 'rhythmus' }, 'rhythmus', 97), { name: 'home' }, { speed: 20 })
    await p.getByText('Schwerpunkt Rhythmus').waitFor(); await click(p, 'Lektion starten')
    await until(p, '.finale', { secs: 90 })
    const { s, li } = await endOfFlight(p, 'Standard')
    ok(s.sessions[0].mode === 'standard' && s.skills.rhythmus.points === 100, `Rhythmus bei ${s.skills.rhythmus.points}`)
    ok(li.find((x) => x.id === 'rhythmus')?.test, 'kein Testknopf')
    await click(p, 'Test starten'); await title(p, 'Rhythmus, Stufe 2')
    return p
  },
  async 'In-Depth-Lektion von Anfang bis Ende'() {
    const p = await open(at(6), { name: 'home' }, { speed: 20 })
    await p.getByRole('radio', { name: /In-Depth/ }).click(); await click(p, 'Lektion starten')
    await until(p, '.finale', { secs: 120 })
    const { s, li } = await endOfFlight(p, 'In-Depth')
    ok(s.sessions[0].mode === 'deep' && li.length >= 4, `${li.length} Kompetenzen`)
    ok(Object.values(s.topics).some((t) => t.depth === 3 && !t.known), 'Thema ohne Vertiefung')
    await p.locator('.finale-go .big').click(); await title(p, 'Lektion abgeschlossen')
    return p
  },
  async 'Notenflug: normal, übersprungen, ohne Bewegung, neu geladen'() {
    const s0 = at(4)
    const start = (o) => open(ending(s0, 'deep'), { name: 'session' }, o)
    const end = (p) => click(p, 'Abschließen', { exact: true })
    await Promise.all([
      (async () => {
        const p = await start()
        await end(p); await title(p, 'Deine Noten von heute')
        // Während des Flugs steigen die Zahlen nur
        const read = () => p.locator('.finale li .num').evaluateAll((l) => l.map((e) => +e.textContent.match(/(\d+) %$/)[1]))
        let a = await read()
        const first = a.join()
        while (!(await p.locator('.finale-go .big').count())) { const b = await read(); ok(b.every((x, i) => x >= a[i]), `${a} fällt auf ${b}`); a = b; await p.waitForTimeout(80) }
        const { li } = await endOfFlight(p, 'normal')
        ok(li.map((x) => x.now).join() !== first, 'nichts dazugekommen')
        await close(p)
      })(),
      ...SIZES.map(async (size) => {
        const p = await start({ size })
        await end(p); await p.waitForTimeout(700); await click(p, 'Überspringen')
        await endOfFlight(p, `übersprungen ${size.join('x')}`)
        await noOverflow(p, size.join('x')); await close(p)
      }),
      (async () => {
        const p = await start({ ctx: { reducedMotion: 'reduce' } })
        await end(p); await p.locator('.finale-go .big').waitFor({ timeout: 700 })
        await endOfFlight(p, 'ohne Bewegung'); await close(p)
      })(),
      (async () => {
        const p = await start()
        await end(p); await p.waitForTimeout(900); const a = await state(p)
        await p.reload(); await p.getByRole('button', { name: 'Lektion starten' }).waitFor()
        const b = await state(p)
        const more = SKILL_IDS.filter((id) => b.skills[id].points > s0.skills[id].points)
        ok(!b.running && b.sessions.length === 1 && more.length >= 3 && JSON.stringify(a.skills) === JSON.stringify(b.skills), `nach dem Neuladen: ${more.length} Kompetenzen mit Zuwachs`)
        await close(p)
      })(),
    ])
  },
  async 'Ein Fingertipp löst nur aus, was beim Berühren da war'() {
    // Der Finger liegt eine Viertelsekunde auf; in dieser Zeit wechselt darunter die Ansicht
    const press = async (p, sel) => {
      const b = await p.locator(sel).first().boundingBox()
      const t = await p.context().newCDPSession(p)
      const touchPoints = [{ x: b.x + b.width / 2, y: b.y + b.height * 0.8 }]
      await t.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints })
      await p.waitForTimeout(250)
      await t.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await p.waitForTimeout(500)
    }
    const p = await open(ending(at(4), 'standard'), { name: 'session' })
    await click(p, 'Abschließen', { exact: true }); await p.waitForTimeout(800)
    await press(p, '.finale-go button')
    ok(await p.locator('.finale-go .big').count(), 'Überspringen hat den Endstand gleich mit weggetippt')
    await press(p, '.finale-go button'); await title(p, 'Lektion abgeschlossen')
    // Der letzte Ton auf der Bildschirmtastatur schiebt das Ergebnis unter den Finger
    const q = await open(base, { name: 'piece', id: 'entchen' })
    await q.waitForSelector('.now')
    const seq = await q.evaluate(() => window.__score().map((n) => n.midi))
    for (const [i, m] of seq.entries()) { if (i < seq.length - 1) { await q.locator(`.key[data-midi="${m}"]`).dispatchEvent('pointerdown'); await q.waitForTimeout(40) } else await press(q, `.key[data-midi="${m}"]`) }
    ok((await q.locator('.result h3').innerText()) === 'Wie lief es?', 'Der letzte Ton hat gleich die Bewertung mit angetippt')
    await close(q)
    return p
  },
  async 'Hinweis nach drei Express-Lektionen'() {
    const sessions = [3, 2, 1].map((i) => ({ at: Date.now() - i * DAY, mode: 'express', seconds: 900, xp: 50 }))
    const p = await open({ ...at(1), sessions }, { name: 'home' })
    await p.getByText('3 Express-Lektionen in Folge.').waitFor()
    await p.getByRole('radio', { name: /Express/ }).click(); await click(p, 'Lektion starten')
    await p.getByRole('dialog', { name: 'Wieder Express?' }).waitFor()
    await click(p, 'Standard starten')
    ok((await state(p)).running.mode === 'standard', 'Standard nicht gestartet')
    return p
  },
  async 'Angefangene Lektion übersteht einen Neustart'() {
    const p = await open(base, { name: 'home' })
    await click(p, 'Lektion starten'); await click(p, 'Verstanden, weiter')
    const blocks = JSON.stringify((await state(p)).running.blocks)
    await p.reload(); await p.getByText('2/', { exact: false }).first().waitFor()
    await click(p, 'Lektion pausieren oder beenden'); await click(p, 'Pausieren', { exact: true })
    await p.getByText(/Angefangene Standard-Lektion, Abschnitt 1 von/).waitFor()
    await click(p, 'Weitermachen'); await p.getByText('2/', { exact: false }).first().waitFor()
    const s = await state(p)
    ok(s.running.step === 1 && JSON.stringify(s.running.blocks) === blocks, 'Schritt oder Plan verloren')
    await click(p, 'Lektion pausieren oder beenden'); await click(p, 'Lektion verwerfen')
    await p.getByRole('button', { name: 'Lektion starten' }).waitFor()
    ok((await state(p)).running === null, 'nicht verworfen')
    return p
  },
  async 'Schwerpunkt lenkt die nächste Lektion'() {
    const s = at(3)
    const p = await open(s, { name: 'skills' })
    await p.getByRole('button', { name: /^Gehör, Stufe 2/ }).click(); await title(p, 'Gehör')
    await click(p, 'Als Schwerpunkt'); await click(p, 'Heute')
    await p.getByText('Schwerpunkt Gehör').waitFor(); await click(p, 'Lektion starten')
    const main = (await state(p)).running.blocks.find((b) => !b.warm)
    ok(main.skill === 'gehoer', `Hauptteil ist ${main.skill}`)
    ok(buildSession(s, 'standard').find((b) => !b.warm).skill !== 'gehoer', 'war ohne Schwerpunkt schon so')
    return p
  },
  async 'Test: bestanden, nicht bestanden, abgebrochen'() {
    const run = (rate) => async () => {
      const p = await open(ready('technik', 0), { name: 'skill', id: 'technik' }, { speed: 10 })
      await click(p, 'Test starten'); await click(p, 'Test beginnen')
      await until(p, '.scores', { rate })
      const s = await state(p)
      if (rate === 3) {
        await title(p, 'Stufe 1 geschafft'); ok(s.skills.technik.level === 1 && s.skills.technik.points === 0, JSON.stringify(s.skills.technik))
        await click(p, 'Fertig')
      } else {
        await title(p, 'Noch nicht ganz'); await p.getByText(/^Für Stufe 1 fehlen im Schnitt \d+ Punkte\./).waitFor()
        ok(s.skills.technik.level === 0 && s.skills.technik.points === 75 && s.skills.technik.weak.length, JSON.stringify(s.skills.technik))
        await click(p, 'Jetzt üben'); await p.waitForSelector('.lesson-bar')
      }
      await close(p)
    }
    const quit = async () => {
      const p = await open(ready('technik', 0), { name: 'home' })
      await click(p, 'Test in Technik starten'); await click(p, 'Test beginnen'); await click(p, 'Test abbrechen')
      await click(p, 'Weitermachen'); await click(p, 'Test abbrechen'); await click(p, 'Abbrechen', { exact: true })
      await p.getByRole('button', { name: 'Test beginnen' }).or(p.getByRole('button', { name: 'Lektion starten' })).first().waitFor()
      const { technik } = (await state(p)).skills
      ok(technik.points === 100 && technik.tries === 0, 'Abbruch hat gezählt')
      await close(p)
    }
    await Promise.all([run(3)(), run(1)(), quit()])
  },
  async 'Freies Üben füllt den Kreis sofort'() {
    const s0 = at(3)
    const p = await open(s0, { name: 'skill', id: 'gehoer' }, { speed: 10 })
    await click(p, 'Jetzt üben'); await until(p, '.hero')
    const from = pct(s0.skills.gehoer.points)
    const now = pct((await state(p)).skills.gehoer.points)
    ok(now > from, `${from} → ${now}`)
    await title(p, `${from} → ${now} %`)
    await click(p, 'Fertig'); await title(p, 'Gehör')
    return p
  },

  async 'Alte .json-Datei wird in Kompetenzen umgerechnet'() {
    const p = await open(at(0), { name: 'settings' })
    await p.locator('input[type=file]').setInputFiles({ name: 'klavier-stand.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(v1())) })
    await title(p, 'Aus deinem Lehrgang sind Kompetenzen geworden')
    ok((await p.locator('.cells > li').count()) === 12, 'nicht alle Kompetenzen zu sehen')
    const s = await state(p)
    const want = { noten: 2, rhythmus: 2, gehoer: 2, haende: 2, blatt: 1, technik: 1, ausdruck: 1, repertoire: 1, tonleitern: 0, akkorde: 0, begleiten: 0, impro: 0 }
    for (const id of SKILL_IDS) ok(s.skills[id].level === want[id], `${id}: Stufe ${s.skills[id].level} statt ${want[id]}`)
    ok(s.version === 2 && s.xp === 1234 && s.pieces.entchen.stars === 3 && s.sessions.length === 1, 'Punkte, Stücke oder Lektionen verloren')
    await click(p, 'Weiter'); await title(p, 'Jeder Finger für sich')
    await p.reload(); await p.getByRole('button', { name: 'Lektion starten' }).waitFor()
    return p
  },
  async 'Alter Stand auf dem Gerät wird übernommen'() {
    const running = { mode: 'standard', startedAt: Date.now() - 6e5, seconds: 400, xpStart: 1200, index: 1, step: 1, blocks: [{ id: 'w', type: 'warmup', title: 'Aufwärmen', minutes: 4, seed: 3, level: 3 }, { id: 'l', type: 'lesson', title: 'x', minutes: 14, lesson: 'u4-1', depths: [1, 2] }, { id: 'p', type: 'piece', title: 'x', minutes: 6, piece: 'ode', review: false }] }
    const p = await open(v1({ running }), null, { key: OLD })
    await title(p, 'Aus deinem Lehrgang sind Kompetenzen geworden'); await click(p, 'Weiter')
    await click(p, 'Weitermachen'); await p.getByText('2/', { exact: false }).first().waitFor()
    const s = await state(p)
    ok(s.running.blocks.map((b) => b.type).join() === 'train,topic,piece' && s.running.step === 1, JSON.stringify(s.running))
    ok(await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).version === 1, OLD), 'Sicherung des alten Stands fehlt')
    await p.reload(); await p.getByText('2/', { exact: false }).first().waitFor()
    return p
  },
  async 'Einstellungen zeigen die laufende Version'() {
    const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
    const p = await open(base, { name: 'settings' })
    ok((await p.locator('.version b').innerText()) === version, 'falsche Versionsnummer')
    ok(/vom \d+\. \w+ \d{4}, Stand [0-9a-f]{7}/.test(await p.locator('.version').innerText()), await p.locator('.version').innerText())
    await p.locator('.versions summary').click()
    ok(await p.locator('.versions h3').first().isVisible() && (await p.locator('.versions h3').first().innerText()).startsWith(version), 'Änderungen fehlen')
    await noOverflow(p, 'Einstellungen')
    return p
  },
  async 'Sichern, Zurücksetzen, Laden'() {
    const p = await open({ ...at(2), xp: 777 }, { name: 'settings' })
    const [d] = await Promise.all([p.waitForEvent('download'), click(p, 'Stand sichern')])
    const f = await d.path()
    await click(p, 'Zurücksetzen'); await click(p, 'Endgültig löschen'); await p.waitForSelector('.hello')
    ok((await state(p)).xp === 0, 'nicht gelöscht')
    await p.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)); s.onboarded = true; localStorage.setItem(k, JSON.stringify(s)); history.replaceState({ route: { name: 'settings' } }, '') }, KEY)
    await p.reload()
    await p.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"version":9}') })
    await p.getByText('keinen gültigen Lernstand').waitFor()
    await p.locator('input[type=file]').setInputFiles(f)
    await p.getByText('Dein Stand wurde geladen.').waitFor()
    const s = await state(p)
    ok(s.xp === 777 && s.skills.rhythmus.level === 1, 'nicht geladen')
    return p
  },

  async 'Schleife, Hände und Bildschirmtasten'() {
    const p = await open(base, { name: 'piece', id: 'ode' })
    await p.waitForSelector('.now')
    const box = await p.locator('.p-sheet').boundingBox()
    await p.mouse.click(box.x + box.width * 0.5, box.y + 60); await p.getByText(/tippe auf den letzten Takt/).waitFor()
    await p.mouse.click(box.x + box.width * 0.75, box.y + 60); await p.getByText(/Takt \d+ bis \d+/).waitFor()
    await click(p, 'Nur die rechte Hand üben'); await click(p, 'Schleife aufheben')
    await p.waitForSelector('.now .rh')
    const before = await p.locator('.sheet-cursor').getAttribute('style')
    await p.locator('.key[data-midi="64"]').dispatchEvent('pointerdown')
    await p.waitForTimeout(300)
    ok(!(await p.locator('.now .lh').count()), 'linke Hand wird mit abgefragt')
    ok((await p.locator('.m-hit').count()) > 0 && before !== (await p.locator('.sheet-cursor').getAttribute('style')), 'Taste hat nicht weitergeschaltet')
    return p
  },
  async 'Weiter erst nach einem Durchgang im Tempo, vorher jede Hand einzeln'() {
    const blocks = [{ id: '0-p', type: 'piece', skill: 'repertoire', piece: 'winter-ade', review: false, minutes: 4, title: 'Repertoire' }, { id: '1-t', type: 'train', skill: 'technik', level: 1, seed: 1, tasks: ['technik.1.rechts'], minutes: 3, title: 'Technik' }]
    const s0 = at(3)
    const p = await open({ ...s0, running: { mode: 'express', startedAt: Date.now(), seconds: 60, xpStart: 0, index: 0, step: 0, blocks, mark: 0, part: { sum: 0, n: 0, done: 0, skipped: 0 }, gain: {}, heard: {} } }, { name: 'session' }, { speed: 20 })
    const shut = async (where) => ok(!(await p.getByRole('button', { name: /^Weiter|überspringen$/ }).count()), `${where}: es geht schon weiter`)
    const perform = async (rate) => { await click(p, 'Ich bin bereit'); await p.locator('.rate').waitFor({ timeout: 20000 }); await click(p, rate) }
    const on = (name) => p.locator('.path .on', { hasText: name }).waitFor({ timeout: 6000 })
    await on('Rechte Hand'); await shut('am Anfang')
    // Üben allein öffnet den Weg nicht
    for (let i = 0; i < 60 && !(await p.locator('.result').count()); i++) await click(p, 'Gespielt, weiter').catch(() => {})
    await click(p, /Sitzt/); await shut('nach dem Üben')
    await perform(/Holprig/); await p.getByText('Ab zwei Sternen geht es weiter.').waitFor(); await shut('mit einem Stern')
    await click(p, 'Mit 80 % Tempo'); await p.locator('.rate').waitFor({ timeout: 20000 }); await click(p, /Geht so/)
    await click(p, 'Weiter: Linke Hand'); await on('Linke Hand'); await shut('vor der linken Hand')
    // Die Station übersteht ein Neuladen
    ok((await state(p)).running.step === 1, 'Station nicht gemerkt')
    await p.reload(); await on('Linke Hand')
    await perform(/Sitzt/); ok(!(await state(p)).pieces['winter-ade'], 'eine Hand zählt schon als ganzes Stück')
    await click(p, 'Weiter: Beide Hände'); await p.waitForSelector('.now .rh'); await shut('vor beiden Händen')
    // Hier darf man frei wählen, aber eine Hand allein reicht nicht
    await click(p, 'Nur die linke Hand üben'); await click(p, 'Im Tempo spielen'); await click(p, 'Start'); await p.locator('.rate').waitFor({ timeout: 20000 }); await click(p, /Sitzt/)
    await p.getByText('Zum Weitergehen zählt es mit beiden Händen').waitFor(); await shut('mit nur einer Hand')
    await perform(/Sitzt/)
    ok((await state(p)).pieces['winter-ade']?.plays === 1, 'Stück nicht genau einmal gezählt')
    await click(p, 'Weiter', { exact: true })
    await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).running?.index === 1, KEY)
    return p
  },
  async 'Notenzeile läuft im Tempo gleichmäßig mit'() {
    await Promise.all([[1180, 820], [390, 844]].map(async (size) => {
      const p = await open(base, { name: 'piece', id: 'ode' }, { size })
      const where = size.join('x')
      await p.waitForSelector('.now'); await click(p, 'Im Tempo spielen'); await click(p, 'Start')
      const seen = await p.evaluate(() => new Promise((done) => {
        const out = []; const view = document.querySelector('.p-sheet').getBoundingClientRect(); const t0 = performance.now()
        const step = () => {
          const t = performance.now() - t0
          const x = document.querySelector('.sheet-host').getBoundingClientRect().left; const c = document.querySelector('.sheet-cursor').getBoundingClientRect(); const h = document.querySelector('.sheet-head').getBoundingClientRect()
          out.push({ t, x, c: (c.left + c.width / 2 - view.left) / view.width, on: c.width > 0, head: h.left - view.left })
          if (t < 14000) requestAnimationFrame(step); else done(out)
        }
        step()
      }))
      const run = seen.filter((x) => x.t > 6000)
      ok(run[0].x - run.at(-1).x > 200, `${where}: Zeile steht still`)
      ok(run.every((x, i) => !i || x.x <= run[i - 1].x + 0.5), `${where}: Zeile springt zurück`)
      // Der Zeiger bleibt im linken Drittel: rechts davon sind die nächsten Takte zu sehen
      ok(run.every((x) => !x.on || (x.c > 0.1 && x.c < 0.5)), `${where}: Zeiger wandert bis ${Math.max(...run.map((x) => x.c)).toFixed(2)}`)
      ok(Math.max(...seen.map((x) => x.head)) - Math.min(...seen.map((x) => x.head)) < 1, `${where}: Schlüssel bleibt nicht stehen`)
      // Weg je halbe Sekunde: kein Halten, kein Sprung
      const at = (t) => run.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a))
      const v = Array.from({ length: 14 }, (_, i) => { const a = at(6200 + i * 500); const b = at(6700 + i * 500); return (a.x - b.x) / (b.t - a.t) })
      ok(Math.max(...v) < Math.min(...v) * 2.2, `${where}: ungleichmäßig ${v.map((x) => (x * 1000).toFixed(0))}`)
      await close(p)
    }))
  },
  async 'Notenbild als Seite bleibt wählbar'() {
    const p = await open(base, { name: 'piece', id: 'ode' })
    await p.waitForSelector('.sheet.flow')
    await click(p, 'Ansicht und Hilfen'); await click(p, 'Seite', { exact: true })
    await p.waitForFunction(() => document.querySelector('.p-sheet.sheet:not(.flow) svg'))
    ok((await state(p)).settings.layout === 'page', 'nicht gespeichert')
    return p
  },
  async 'Rhythmus klopfen wird bewertet'() {
    const p = await open(base, { name: 'tool', id: 'rhythm' })
    await p.waitForSelector('.rhythm-sheet svg')
    await click(p, 'Klopfen', { exact: true })
    await p.waitForSelector('.pad.live')
    for (let i = 0; i < 40 && !(await p.getByText('% getroffen').count()); i++) { await p.locator('.pad').dispatchEvent('pointerdown'); await p.waitForTimeout(350) }
    await p.getByText('% getroffen').waitFor({ timeout: 3000 })
    return p
  },
  async 'Jam und Metronom laufen'() {
    const p = await open(base, { name: 'tool', id: 'jam', arg: 'blues' })
    await click(p, 'Begleitung starten'); await p.waitForSelector('.jam-bar.on', { timeout: 6000 }); await p.waitForSelector('.key.tone')
    await click(p, 'Stopp')
    const q = await open(base, { name: 'tool', id: 'metronome' })
    await click(q, 'Start'); await q.waitForSelector('.metro-dots .live')
    await close(q)
    return p
  },
  async 'Offline nutzbar'() {
    const p = await open(base, { name: 'home' })
    await p.evaluate(() => navigator.serviceWorker.ready)
    await p.waitForFunction(async () => (await caches.keys()).some((k) => k.startsWith('klavierstunde')))
    await p.waitForTimeout(500)
    await p.context().setOffline(true); await p.reload()
    await click(p, 'Repertoire'); await click(p, /Alle meine Entchen/)
    await p.waitForSelector('.sheet svg')
    ok(await p.evaluate(async () => (await fetch('./samples/60.mp3')).ok), 'Klänge fehlen offline')
    return p
  },
  async 'Alle Ansichten passen auf Tablet und Handy'() {
    const s = near(at(5), 'noten')
    await Promise.all(SIZES.map(async (size) => {
      const p = await open(s, { name: 'home' }, { size })
      for (const x of VIEWS) {
        const where = `${size.join('x')} ${x.name} ${x.id ?? ''}`
        await visit(p, x)
        await p.waitForTimeout(110)
        await noOverflow(p, where)
        const mute = await p.evaluate(() => [...document.querySelectorAll('button, input:not([hidden]), [role=img]')].filter((e) => !e.textContent.trim() && !e.getAttribute('aria-label')).map((e) => e.outerHTML.slice(0, 80)))
        ok(!mute.length, `${where}: ohne Beschriftung ${mute}`)
      }
      await close(p)
    }))
  },
}

/** Das gezeigte Stück im Takt der App vorspielen: Der Vorzähler beginnt mit dem Knopf */
async function inTime(p, spare) {
  const len = await p.evaluate(async () => {
    const seq = window.__score(); const d = window.__score.def; const spt = 60 / d.tempo / 960
    const lead = 0.25 + (d.time[0] * 4 / d.time[1]) * 960 * spt
    // Klänge vorab laden, dann gleichzeitig mit dem Vorzähler starten
    await window.piano([...new Set(seq.map((n) => n.midi))].map((m) => ({ m, t: 0, d: 0.01, v: 0 })))
    ;[...document.querySelectorAll('.btn.go')][0].click()
    const ev = seq.map((n) => ({ m: n.midi, t: lead + n.start * spt + (Math.random() - 0.5) * 0.04, d: n.dur * spt * 0.9 }))
    await window.piano(ev); return ev[ev.length - 1].t
  })
  await p.locator('.result').waitFor({ timeout: (len + spare) * 1000 })
}

const PARTS = 8
// Alle Schritte aller Themen einmal öffnen, auf mehrere Seiten verteilt
for (let part = 0; part < PARTS; part++) tests[`Themen vollständig (${part + 1}/${PARTS})`] = async () => {
  const p = await open(at(3), { name: 'home' }, { speed: 40 })
  let steps = 0
  for (const { id } of TOPICS.filter((_, i) => i % PARTS === part)) {
    await visit(p, { name: 'topic', id, depth: 3 })
    await p.waitForSelector('.lesson-bar')
    while (await p.locator('.lesson-bar').count()) {
      if (await p.locator('.practice, .ex-sheet, .mini-sheet, .rhythm-sheet').count()) await p.waitForSelector('.sheet svg', { timeout: 5000 })
      const name = await p.locator('.step-title').first().innerText()
      ok(name.length > 1, `${id}: Schritt ohne Titel`)
      await noOverflow(p, `${id} ${name}`)
      if (p.errs.length) throw new Error(`${id} „${name}“: ${p.errs[0]}`)
      steps++
      // Spielschritte öffnen sich erst nach einem gelungenen Durchgang im Tempo
      const skip = p.getByRole('button', { name: 'Schritt überspringen' })
      const end = Date.now() + 60000
      while (await skip.isDisabled()) { ok(Date.now() < end, `${id} „${name}“: Weg bleibt zu`); await act(p) }
      await skip.click()
    }
    ok(await p.getByRole('button', { name: /Sitzt/ }).count(), `${id}: kein Abschluss`)
  }
  ok(steps > 40, `nur ${steps} Schritte`)
  return p
}
// Jeden Test auf jeder Stufe bis zum Ergebnis bringen, dazu eine Stufe jenseits der fünften
const EXAMS = SKILL_IDS.flatMap((id, k) => Array.from({ length: TOP + (k % 4 === 0 ? 1 : 0) }, (_, level) => [id, level]))
for (let part = 0; part < PARTS; part++) tests[`Tests aller Stufen (${part + 1}/${PARTS})`] = async () => {
  for (const [id, level] of EXAMS.filter((_, i) => i % PARTS === part)) {
    const where = `${skillDef(id).name} ${level + 1}`
    const p = await open(ready(id, level), { name: 'test', id }, { speed: 40 })
    await click(p, 'Test beginnen')
    await until(p, '.scores').catch((e) => { throw new Error(`${where}: ${e.message}`) })
    const scores = await p.locator('.scores .num').evaluateAll((l) => l.map((e) => +e.textContent))
    const up = await p.getByRole('heading', { name: `Stufe ${level + 1} geschafft` }).count()
    const now = (await state(p)).skills[id]
    const mean = scores.reduce((a, b) => a + b, 0) / scores.length
    ok(scores.length > 0 && scores.every((x) => x >= 0 && x <= 100), `${where}: Punkte ${scores}`)
    ok(up ? now.level === level + 1 && now.points === 0 && mean >= 79.5 : now.level === level && now.points === 75 && (mean < 80.5 || Math.min(...scores) < 60), `${where}: ${scores} ergibt ${JSON.stringify(now)}`)
    if (p.errs.length) throw new Error(`${where}: ${p.errs[0]}`)
    await p.context().close()
  }
}

const args = process.argv.slice(2)
const short = args.includes('--kurz')
const only = args.filter((x) => x !== '--kurz').map((x) => x.toLowerCase())
const queue = Object.entries(tests).filter(([n]) => !only.length || only.some((x) => n.toLowerCase().includes(x)))
let bad = 0
const run = async ([name, f]) => {
  const t = Date.now()
  let p
  try {
    p = await f()
    if (p?.errs.length) throw new Error('Fehler in der Konsole: ' + p.errs.join(' | '))
    if (!short) console.log(`ok    ${name} (${((Date.now() - t) / 1000).toFixed(1)} s)`)
  } catch (e) { bad++; console.log(`FEHLT ${name}\n      ${String(e.message).split('\n').slice(0, 6).join('\n      ')}`) }
  await p?.context().close().catch(() => {})
}
// Mikrofontests brauchen gleichmäßige Rechenzeit: nacheinander, danach der Rest parallel
for (const t of queue.filter(([n]) => n.startsWith('Mikrofon'))) await run(t)
const rest = queue.filter(([n]) => !n.startsWith('Mikrofon'))
await Promise.all(Array.from({ length: 4 }, async () => { while (rest.length) await run(rest.shift()) }))
await browser.close()
await server.close()
console.log(bad ? `${bad} von ${queue.length} fehlgeschlagen` : `${queue.length} Tests bestanden`)
process.exit(bad ? 1 : 0)
