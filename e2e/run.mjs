/* Durchgehende Tests im echten Browser gegen die gebaute App (vorher: npm run build).
   Aufruf: node e2e/run.mjs [Teil des Testnamens] */
import { createRequire } from 'node:module'
import { preview } from 'vite'

let pw
for (const from of [import.meta.url, '/usr/']) { try { pw = createRequire(from)('playwright'); break } catch { /* weiter suchen */ } }
if (!pw) { console.error('Playwright fehlt: npm i -D playwright && npx playwright install chromium'); process.exit(1) }

const server = await preview({ preview: { port: 4177, strictPort: false }, logLevel: 'error' })
const URL_ = server.resolvedUrls.local[0]
const browser = await pw.chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv') }
const base = { version: 1, onboarded: true, settings: { useMic: false } }
const ok = (c, m) => { if (!c) throw new Error(m) }

async function open(state, route, { mic = false, size = [1180, 820], ctx = {} } = {}) {
  const c = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true, ...ctx })
  await c.addInitScript(([state, route]) => {
    if (sessionStorage.seeded) return
    sessionStorage.seeded = '1'
    if (state) localStorage.setItem('learnpiano-v1', JSON.stringify(state))
    if (route) history.replaceState({ route }, '')
  }, [state, route])
  // Ersetzt nur das Aufnahmegerät: echte Klavieraufnahmen laufen durch dieselbe Erkennung wie am Tablet
  if (mic) await c.addInitScript(() => {
    const ac = new AudioContext()
    const dest = ac.createMediaStreamDestination()
    const cache = new Map()
    const load = async (m) => { if (!cache.has(m)) cache.set(m, await ac.decodeAudioData(await (await fetch(`./samples/${m}.mp3`)).arrayBuffer())); return cache.get(m) }
    const hiss = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate)
    const d = hiss.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.0012
    const n = ac.createBufferSource(); n.buffer = hiss; n.loop = true; n.connect(dest); n.start()
    navigator.mediaDevices.getUserMedia = async () => dest.stream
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
  })
  const p = await c.newPage()
  p.errs = []
  p.on('pageerror', (e) => p.errs.push(e.message))
  p.on('console', (m) => { if (m.type() === 'error') p.errs.push(m.text()) })
  await p.goto(URL_)
  await p.waitForSelector('main')
  return p
}
const state = (p) => p.evaluate(() => new Promise((r) => setTimeout(() => r(JSON.parse(localStorage.getItem('learnpiano-v1'))), 350)))
const click = (p, name, o = {}) => p.getByRole('button', { name, ...o }).first().click({ timeout: 6000 })
const noOverflow = async (p, where) => { const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(o <= 0, `${where}: ${o}px zu breit`) }

/** Bedient den gerade sichtbaren Schritt so, wie es jemand ohne Mikrofon täte */
async function act(p) {
  const n = await p.evaluate(() => {
    const vis = (e) => e && e.offsetParent !== null && !e.disabled
    const all = [...document.querySelectorAll('main button')].filter(vis)
    const by = (re) => all.find((b) => re.test(b.textContent.trim()))
    const tap = (b, w) => { b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); b.click(); return w }
    const res = document.querySelector('.result')
    if (res) { const r = res.querySelector('.card-btn:last-child') ?? [...res.querySelectorAll('.btn.primary')].pop(); if (r) return tap(r, 'ergebnis') }
    const s = by(/^Sitzt, weitergehen/); if (s) return tap(s, 'lektion fertig')
    const f = document.querySelector('.finished .btn.primary'); if (vis(f)) return tap(f, 'fertig')
    const v = by(/^(Verstanden, weiter)/); if (v) return tap(v, 'text')
    if (document.querySelector('.practice')) { const g = by(/^Gespielt, weiter/); if (g) return tap(g, 'spielen'); return 'warte' }
    const t = [...document.querySelectorAll('.tick:not(.on)')][0]; if (t) return tap(t, 'haken')
    if (document.querySelector('.rhythm-sheet')) { const w = by(/^Weiter/); if (w) return tap(w, 'rhythmus'); (document.querySelector('.lesson-bar [aria-label="Schritt überspringen"]') ?? document.querySelector('.s-top .btn'))?.click(); return 'rhythmus übersprungen' }
    const g = by(/^Gegriffen/); if (g) return tap(g, 'akkord')
    const e = document.querySelector('.ear-play'); if (vis(e) && document.querySelector('.answer:disabled') && !by(/^Weiter/)) return tap(e, 'hören')
    const w = by(/^(Weiter|Alles erledigt)$/); if (w) return tap(w, 'weiter')
    const a = document.querySelector('.answer:not(:disabled)'); if (vis(a)) return tap(a, 'antwort')
    const c = document.querySelector('.note-card')
    if (c) { const ks = [...document.querySelectorAll('.keys .key')]; const k = document.querySelector('.key.next') ?? ks[Math.floor(Math.random() * ks.length)]; return tap(k, 'note') }
    return 'nichts'
  })
  await p.waitForTimeout(n === 'warte' || n === 'nichts' ? 60 : 12)
  return n
}

const tests = {
  async 'Einrichtung ohne Mikrofon führt zur Startseite'() {
    const p = await open(null, null)
    await click(p, 'Einrichten'); await click(p, 'Weiter'); await click(p, 'Ohne Mikrofon üben')
    await click(p, 'Einstufung starten')
    // Stufe 1 richtig, Stufe 2 abbrechen
    await click(p, 'G', { exact: true }); await click(p, 'Zwei'); await click(p, '1', { exact: true })
    await p.waitForSelector('.example .sheet svg')
    await click(p, 'Sicher und flüssig')
    for (let i = 0; i < 3; i++) await click(p, 'Weiß ich nicht')
    await click(p, 'Zu schwer')
    await p.getByText('Du startest bei Kapitel 2').waitFor()
    await click(p, /Los geht/)
    await p.getByRole('heading', { name: 'Der Bassschlüssel' }).waitFor()
    const s = await state(p)
    ok(s.onboarded && s.skipped.join() === 'u1' && s.settings.useMic === false, 'Stand falsch: ' + JSON.stringify(s.skipped))
    return p
  },
  async 'Mikrofon-Einrichtung misst Raum, Stimmung und Probe'() {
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
    const p = await open({ ...base, settings: { useMic: true } }, { name: 'piece', id: 'haenschen-2' }, { mic: true })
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
    const p = await open({ ...base, settings: { useMic: true } }, { name: 'piece', id: 'entchen' }, { mic: true })
    await p.waitForSelector('.mic-chip.on'); await p.waitForSelector('.now')
    const first = await p.locator('.now').innerText()
    await p.evaluate(() => window.piano([{ m: 66, t: 0.3, d: 0.5 }, { m: 70, t: 1, d: 0.5 }]))
    await p.locator('.key.bad').first().waitFor({ timeout: 4000 })
    await p.waitForTimeout(1500)
    ok((await p.locator('.now').innerText()) === first, 'ist weitergesprungen')
    return p
  },
  async 'Mikrofon: im Tempo gespielt und bewertet'() {
    const p = await open({ ...base, settings: { useMic: true } }, { name: 'piece', id: 'ode-rh' }, { mic: true })
    await p.waitForSelector('.mic-chip.on')
    await click(p, 'Im Tempo spielen')
    const len = await p.evaluate(async () => {
      const seq = window.__score(); const d = window.__score.def; const spt = 60 / d.tempo / 960
      const lead = 0.25 + 4 * 960 * spt
      // Klänge vorab laden, dann gleichzeitig mit dem Vorzähler starten
      await window.piano([{ m: 60, t: 0, d: 0.01, v: 0 }, { m: 63, t: 0, d: 0.01, v: 0 }, { m: 66, t: 0, d: 0.01, v: 0 }])
      ;[...document.querySelectorAll('.btn.go')][0].click()
      const ev = seq.map((n) => ({ m: n.midi, t: lead + n.start * spt + (Math.random() - 0.5) * 0.04, d: n.dur * spt * 0.9 }))
      await window.piano(ev); return ev[ev.length - 1].t
    })
    await p.locator('.result').waitFor({ timeout: (len + 6) * 1000 })
    const t = (await p.locator('.result').innerText()).replace(/\n/g, ' ')
    const s = await state(p)
    ok(s.pieces['ode-rh']?.stars === 3 && s.pieces['ode-rh'].tempo === 100, t)
    return p
  },
  async 'Express-Einheit ohne Mikrofon von Anfang bis Ende'() {
    const p = await open({ ...base, lessons: { 'u1-1': { done: 1, depth: 2, stars: 3 } } }, { name: 'home' })
    await p.getByRole('radio', { name: /Express/ }).click(); await click(p, 'Einheit starten')
    for (let i = 0; i < 900 && !(await p.getByText('Einheit abgeschlossen').count()); i++) await act(p)
    await p.getByText('Einheit abgeschlossen').waitFor({ timeout: 2000 })
    const s = await state(p)
    ok(s.sessions.length === 1 && s.sessions[0].mode === 'express' && s.running === null && s.lessons['u1-2'].depth === 1, JSON.stringify(s.sessions))
    ok(s.xp > 30, 'keine Punkte')
    await click(p, 'Fertig'); await p.getByRole('heading', { name: 'Wie lange klingt ein Ton?' }).waitFor()
    return p
  },
  async 'Hinweis nach drei Express-Einheiten'() {
    const sessions = [3, 2, 1].map((i) => ({ at: Date.now() - i * 864e5, mode: 'express', seconds: 900, xp: 50 }))
    const p = await open({ ...base, sessions }, { name: 'home' })
    await p.getByText('3 Express-Einheiten in Folge.').waitFor()
    await p.getByRole('radio', { name: /Express/ }).click(); await click(p, 'Einheit starten')
    await p.getByRole('dialog', { name: 'Wieder Express?' }).waitFor()
    await click(p, 'Standard starten')
    ok((await state(p)).running.mode === 'standard', 'Standard nicht gestartet')
    return p
  },
  async 'Angefangene Einheit übersteht einen Neustart'() {
    const p = await open(base, { name: 'home' })
    await click(p, 'Einheit starten'); await click(p, 'Verstanden, weiter')
    await state(p); await p.reload()
    await p.getByText('2/', { exact: false }).first().waitFor()
    await click(p, 'Einheit pausieren oder beenden'); await click(p, 'Pausieren', { exact: true }); await click(p, 'Weitermachen')
    ok((await state(p)).running.step === 1, 'Schritt verloren')
    return p
  },
  async 'Schleife, Hände und Bildschirmtasten'() {
    const p = await open(base, { name: 'piece', id: 'ode' })
    await p.waitForSelector('.now')
    const box = await p.locator('.sheet-host').boundingBox()
    await p.mouse.click(box.x + box.width * 0.5, box.y + 60); await p.getByText(/tippe auf den letzten Takt/).waitFor()
    await p.mouse.click(box.x + box.width * 0.75, box.y + 60); await p.getByText(/Takt \d+ bis \d+/).waitFor()
    await click(p, 'Rechts', { exact: true }); await click(p, 'Schleife aufheben')
    await p.waitForSelector('.now .rh')
    const before = await p.locator('.sheet-cursor').getAttribute('style')
    await p.locator('.key[data-midi="64"]').dispatchEvent('pointerdown')
    await p.waitForTimeout(300)
    ok((await p.locator('.m-hit').count()) > 0 && before !== (await p.locator('.sheet-cursor').getAttribute('style')), 'Taste hat nicht weitergeschaltet')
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
    await click(q, 'Start'); await q.waitForSelector('.metro-dots .on')
    p.errs.push(...q.errs); await q.context().close()
    return p
  },
  async 'Sichern, Zurücksetzen, Laden'() {
    const p = await open({ ...base, xp: 777 }, { name: 'settings' })
    const [d] = await Promise.all([p.waitForEvent('download'), click(p, 'Stand sichern')])
    const f = await d.path()
    await click(p, 'Zurücksetzen'); await click(p, 'Endgültig löschen'); await p.waitForSelector('.hello')
    ok((await state(p)).xp === 0, 'nicht gelöscht')
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('learnpiano-v1')); s.onboarded = true; localStorage.setItem('learnpiano-v1', JSON.stringify(s)); history.replaceState({ route: { name: 'settings' } }, '') })
    await p.reload()
    await p.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"version":9}') })
    await p.getByText('keinen gültigen Lernstand').waitFor()
    await p.locator('input[type=file]').setInputFiles(f)
    await p.getByText('Dein Stand wurde geladen.').waitFor()
    ok((await state(p)).xp === 777, 'nicht geladen')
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
    const r = [{ name: 'home' }, { name: 'path' }, { name: 'library' }, { name: 'training' }, { name: 'progress' }, { name: 'settings' }, { name: 'piece', id: 'chopin-7' }, { name: 'lesson', id: 'u4-1' }, { name: 'lesson', id: 'u4-1', depth: 2 }, ...['notes', 'rhythm', 'chords', 'ear', 'scales', 'sight', 'metronome', 'lexicon', 'free', 'jam'].map((id) => ({ name: 'tool', id })), { name: 'tool', id: 'jam', arg: 'blues' }]
    const errs = []
    await Promise.all([[1180, 820], [1024, 768], [820, 1180], [390, 844], [800, 480]].map(async (size) => {
      const p = await open(base, { name: 'home' }, { size })
      for (const x of r) {
        await p.evaluate((route) => { history.pushState({ route }, ''); dispatchEvent(new PopStateEvent('popstate', { state: { route } })) }, x)
        await p.waitForTimeout(120)
        await noOverflow(p, `${size.join('x')} ${x.name} ${x.id ?? ''}`)
      }
      errs.push(...p.errs); await p.context().close()
    }))
    ok(!errs.length, errs.join('\n'))
  },
}
for (const [mode, label, done] of [['standard', 'Standard', 14], ['deep', 'In-Depth', 40]]) tests[`${label}-Einheit in Kapitel ${done > 20 ? 7 : 3} von Anfang bis Ende`] = async () => {
  const skipped = done > 20 ? ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'] : ['u1', 'u2']
  const p = await open({ ...base, skipped }, { name: 'home' })
  await p.getByRole('radio', { name: new RegExp(label) }).click(); await click(p, 'Einheit starten')
  for (let i = 0; i < 2500 && !(await p.getByText('Einheit abgeschlossen').count()); i++) await act(p)
  await p.getByText('Einheit abgeschlossen').waitFor({ timeout: 2000 })
  const s = await state(p)
  ok(s.sessions[0].mode === mode && Object.keys(s.lessons).length === 1, JSON.stringify(s.lessons))
  return p
}
// Alle Schritte aller Lektionen einmal öffnen, auf mehrere Seiten verteilt
for (let part = 0; part < 4; part++) tests[`Lektionen vollständig (${part + 1}/4)`] = async () => {
  const p = await open(base, { name: 'home' })
  const ids = Array.from({ length: 10 }, (_, u) => Array.from({ length: 7 }, (_, l) => `u${u + 1}-${l + 1}`)).flat().filter((_, i) => i % 4 === part)
  let steps = 0
  for (const id of ids) {
    await p.evaluate((route) => { history.pushState({ route }, ''); dispatchEvent(new PopStateEvent('popstate', { state: { route } })) }, { name: 'lesson', id, depth: 3 })
    await p.waitForTimeout(30)
    if (!(await p.locator('.lesson-bar').count())) continue
    for (;;) {
      const has = await p.evaluate(() => !!document.querySelector('.lesson-bar'))
      if (!has) break
      if (await p.locator('.practice, .ex-sheet, .mini-sheet, .rhythm-sheet').count()) await p.waitForSelector('.sheet svg', { timeout: 5000 })
      const title = await p.locator('.step-title').first().innerText()
      ok(title.length > 1, `${id}: Schritt ohne Titel`)
      await noOverflow(p, `${id} ${title}`)
      if (p.errs.length) throw new Error(`${id} „${title}“: ${p.errs[0]}`)
      steps++
      await p.getByRole('button', { name: 'Schritt überspringen' }).click()
    }
    ok(await p.getByRole('button', { name: /Sitzt/ }).count(), `${id}: kein Abschluss`)
  }
  ok(steps > 60, `nur ${steps} Schritte`)
  return p
}

const only = process.argv[2]
const queue = Object.entries(tests).filter(([n]) => !only || n.toLowerCase().includes(only.toLowerCase()))
let bad = 0
const run = async ([name, f]) => {
  const t = Date.now()
  let p
  try {
    p = await f()
    if (p?.errs.length) throw new Error('Fehler in der Konsole: ' + p.errs.join(' | '))
    console.log(`ok    ${name} (${((Date.now() - t) / 1000).toFixed(1)} s)`)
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
