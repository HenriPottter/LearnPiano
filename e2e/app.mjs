/* Browsertests der Abläufe ohne Mikrofon. */
import { SKILL_IDS } from '../src/content/skills.ts'
import { buildSession } from '../src/state/session.ts'
import { readFileSync } from 'node:fs'
import { DAY, ok, KEY, OLD, base, at, horned, near, ready, ending, v1, open, close, visit, state, click, title, noOverflow, pct, until, endOfFlight } from './helpers.mjs'

const VIEWS = [
  ...['home', 'skills', 'library', 'training', 'progress', 'settings', 'mic', 'placement'].map((name) => ({ name })),
  ...['noten', 'begleiten', 'repertoire', 'impro'].map((id) => ({ name: 'skill', id })), { name: 'topic', id: 'u4-1' }, { name: 'topic', id: 'u4-1', depth: 2 }, { name: 'piece', id: 'chopin-7' },
  ...['technik', 'gehoer', 'rhythmus', 'akkorde'].map((id) => ({ name: 'train', id })), { name: 'test', id: 'noten' },
  ...['notes', 'rhythm', 'chords', 'ear', 'scales', 'sight', 'metronome', 'lexicon', 'free', 'jam'].map((id) => ({ name: 'tool', id })), { name: 'tool', id: 'jam', arg: 'blues' },
]
const SIZES = [[1180, 820], [1024, 768], [820, 1180], [390, 844], [800, 480]]

export const appTests = {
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

  async 'Einrichtung: gesicherter Stand lässt sich gleich laden'() {
    const p = await open(null, null)
    const load = async (text) => {
      const [choice] = await Promise.all([p.waitForEvent('filechooser'), click(p, 'Stand laden')])
      await choice.setFiles({ name: 'stand.json', mimeType: 'application/json', buffer: Buffer.from(text) })
    }
    await load('{"version":9}'); await p.getByText('keinen gültigen Lernstand').waitFor()
    ok(!(await state(p))?.onboarded && (await p.getByRole('button', { name: 'Einrichten' }).count()) === 1, 'Einrichtung nach falscher Datei verlassen')
    await load(JSON.stringify(horned([], { xp: 777 })))
    await p.getByRole('button', { name: 'Lektion starten' }).waitFor()
    const s = await state(p)
    ok(s.onboarded && s.xp === 777 && s.instrument === 'trumpet' && s.topics['t-probe'], 'nicht geladen: ' + JSON.stringify(s).slice(0, 300))
    await p.reload(); await p.getByRole('button', { name: 'Lektion starten' }).waitFor()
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
    ok(s.version === 3 && s.xp === 1234 && s.pieces.entchen.stars === 3 && s.sessions.length === 1, 'Punkte, Stücke oder Lektionen verloren')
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
    // Ein langsames Übungstempo gilt nicht fürs Vorspielen
    const tempo = () => p.getByRole('group', { name: 'Tempo' }).locator('.num').innerText()
    await click(p, 'Im Tempo spielen'); ok((await tempo()) === '100 %', 'Übung beginnt mit ' + (await tempo()))
    for (let i = 0; i < 4; i++) await p.getByRole('group', { name: 'Tempo' }).getByRole('button').first().click()
    ok((await tempo()) === '80 %', 'Tempo nicht verstellt: ' + (await tempo()))
    await click(p, 'Ich bin bereit'); ok(/100 % Tempo/.test(await p.locator('.stage').innerText()), 'Vorspielen: ' + (await p.locator('.stage').innerText()))
    await p.locator('.rate').waitFor({ timeout: 20000 }); await click(p, /Holprig/)
    await p.getByText('Ab zwei Sternen geht es weiter.').waitFor(); await shut('mit einem Stern')
    ok(!(await p.getByRole('button', { name: /^Mit \d+ % Tempo$/ }).count()), 'langsameres Vorspielen angeboten')
    // Zum Weitergehen reicht ein Durchgang mit 80 % beim Üben
    await click(p, 'Zurück zum Üben'); ok((await tempo()) === '80 %', 'Übungstempo beim Zurückgehen verloren: ' + (await tempo()))
    await click(p, 'Start'); await p.locator('.rate').waitFor({ timeout: 20000 }); await click(p, /Geht so/)
    await click(p, 'Weiter: Linke Hand'); await on('Linke Hand'); await shut('vor der linken Hand')
    await click(p, 'Im Tempo spielen'); ok((await tempo()) === '100 %', 'Tempo nach der Übung nicht zurückgesetzt: ' + (await tempo())); await click(p, 'Üben, die App wartet auf dich')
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
