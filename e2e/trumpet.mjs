/* Browsertests der Trompete: Umschalter, erste und geplante Lektionen mit und ohne Mikrofon, Kreise, Einstellungen.
   Die nachgebildeten Töne sind Aufnahmen einer Trompete, notiert c' (60) klingt als b (58). */
import { DAY, ok, base, at, near, horn, horned, ending, listening, KEY, PIANO, open, close, visit, state, click, title, noOverflow, until, endOfFlight } from './helpers.mjs'

const lesson = { name: 'session' }
const valve = (p, v) => p.getByRole('button', { name: `Ventil ${v}` })
const down = (p) => p.locator('.tromp [aria-pressed]').evaluateAll((b) => b.map((x, i) => (x.getAttribute('aria-pressed') === 'true' ? i + 1 : '')).join(''))
const shown = (p) => p.locator('.tromp').getAttribute('aria-label')
const GRIP = { C: '', D: '13', E: '12' }

/** Fragt der Griff-Trainer, antwortet dies richtig oder absichtlich falsch */
async function answer(p, right = true) {
  const name = (await p.locator('.ton b').innerText()).trim()
  const g = right ? GRIP[name] : '2'
  for (const v of g) await valve(p, v).dispatchEvent('pointerdown')
  ok((await down(p)) === g, `gedrückt ${await down(p)} statt ${g}`)
  await click(p, 'Fertig')
  await p.getByText(right ? /^Richtig, / : /^Noch nicht, /).waitFor({ timeout: 2000 })
  return name
}
/** Gezeigte Noten auf der Trompete vorspielen, `secs` je Viertel */
const blow = (p, secs, more = {}) => p.evaluate(async ([secs, more]) => {
  const e = window.__score().map((n) => ({ m: n.midi, t: 0.4 + (n.start / 960) * secs, d: (n.dur / 960) * secs, ...more }))
  await window.horn(e); return e.at(-1).t + e.at(-1).d
}, [secs, more])

export const trumpetTests = {
  async 'Mikrofon: erste Trompetenlektion ganz gespielt'() {
    const p = await open(listening(horn(false, 2)), lesson, { mic: true })
    await p.waitForSelector('.mic-chip.on')
    // Falscher Ton: klingend f' ist notiert G' und zählt, klingend c' ist notiert D und zählt nicht
    await p.evaluate(() => window.horn([{ m: 60, t: 0.3, d: 1.6 }]))
    await p.getByText('Das klingt wie D.').waitFor({ timeout: 4000 })
    ok(await p.getByRole('button', { name: 'Ohne Treffer weiter' }).count(), 'D wurde als erster Ton gewertet')
    await p.waitForTimeout(700)
    await p.evaluate(() => window.horn([{ m: 58, t: 0.3, d: 1.8 }]))
    await p.getByText('Das war ein C.').waitFor({ timeout: 4000 })
    await click(p, 'Weiter', { exact: true }); await click(p, 'Verstanden, weiter')
    for (const name of ['Drei Töne', 'Deine erste Melodie']) {
      await title(p, name); await p.waitForSelector('.now')
      const len = await blow(p, 0.7, { cents: -20 })
      await p.waitForTimeout(len * 1000)
      const hits = await p.locator('.m-hit').count()
      const all = await p.evaluate(() => window.__score().length)
      ok(hits === all || await p.locator('.result').count(), `${name}: ${hits} von ${all} Tönen gehört`)
      // „Ich bin bereit“ zählt sofort ein; Aufnahmen vorher laden, dann gleichzeitig mit dem Vorzähler beginnen
      const end = await p.evaluate(async () => {
        const seq = window.__score(), d = window.__score.def
        await window.horn([...new Set(seq.map((n) => n.midi))].map((m) => ({ m, t: 0, d: 0.06, v: 0 })))
        ;[...document.querySelectorAll('button')].filter((b) => b.textContent.startsWith('Ich bin bereit')).at(-1).click()
        while (!document.querySelector('.stage')) await new Promise((r) => setTimeout(r, 5))
        const s = 60 / (d.tempo * parseInt(document.querySelector('.stage').textContent.match(/(\d+) % Tempo/)[1]) / 100) / 960
        const e = seq.map((n) => ({ m: n.midi, t: 0.25 + 4 * 960 * s + n.start * s, d: n.dur * s }))
        await window.horn(e); return e.at(-1).t + e.at(-1).d
      })
      await p.locator('.result').waitFor({ timeout: (end + 5) * 1000 })
      const st = await p.locator('.result .stars .on').count()
      ok(st >= 2, `${name} im Tempo: ${st} Sterne, ${await p.locator('.result').innerText()}`)
      await p.locator('.result .btn.primary').last().click()
    }
    await title(p, 'Erste Lektion geschafft')
    const s = await state(p)
    ok(s.topics['t-probe'] && s.trumpet.trial === null && s.trumpet.begun, JSON.stringify(s.trumpet))
    ok(Object.keys(s.pieces).length === 0 && s.sessions.length === 0 && Object.keys(s.noteStats).length === 0, 'Trompete schreibt in den Klavierstand')
    return p
  },
  async 'Mikrofon: Trompete, falscher Ton und gehaltener Ton'() {
    const p = await open(listening(horn(false, 4)), lesson, { mic: true })
    await p.waitForSelector('.mic-chip.on'); await p.waitForSelector('.now')
    // Statt C kommt G heraus: gleicher Griff, nur Luft und Ansatz helfen
    await p.evaluate(() => window.horn([{ m: 65, t: 0.3, d: 0.8 }]))
    await p.getByText('Gehört: G. Dieser Ton hat denselben Griff. Achte auf Luft und Ansatz.').waitFor({ timeout: 4000 })
    ok((await p.locator('.m-hit, .m-late').count()) === 0, 'G zählt als C')
    await p.waitForTimeout(900)
    ok(await p.locator('.slip').count(), 'Der Hinweis verschwindet zu früh')
    // Vier Sekunden C zählen einmal, danach wird D mit 1 und 3 gezeigt
    await p.evaluate(() => window.horn([{ m: 58, t: 0.3, d: 4 }]))
    await p.waitForTimeout(4600)
    // Nach dem falschen Ton steht das C als „spät getroffen“ da
    const got = await p.locator('.m-hit, .m-late').count()
    ok(got === 1, `gehaltener Ton zählt ${got} Mal`)
    ok((await shown(p)) === 'Griff: mit 1 und 3' && (await p.locator('.tromp .ab').count()) >= 2, await shown(p))
    // Statt D kommt E: anderer Griff, die App nennt den richtigen und behauptet nicht, welcher gedrückt war
    await p.evaluate(() => window.horn([{ m: 62, t: 0.3, d: 0.8 }]))
    await p.getByText('Gehört: E. Für D: Ventile 1 und 3 drücken.').waitFor({ timeout: 4000 })
    return p
  },
  async 'Mikrofon: Einrichtung an der Trompete'() {
    const p = await open(horn(false), { name: 'mic' }, { mic: true })
    await click(p, 'Mikrofon erlauben')
    await title(p, 'Blas einen Ton')
    await p.evaluate(() => window.horn([{ m: 65, t: 0.3, d: 1.6 }]))
    await p.getByText('Das klang wie G.').waitFor({ timeout: 5000 })
    const s = await state(p)
    ok(s.trumpet.gate !== base.trumpet.gate && s.settings.gate === base.settings.gate, `Schwellen: Trompete ${s.trumpet.gate}, Klavier ${s.settings.gate}`)
    return p
  },
  async 'Trompete: Umschalter lässt beide Lektionen stehen'() {
    const p = await open(at(3), { name: 'home' })
    await click(p, 'Lektion starten'); await click(p, 'Lektion pausieren'); await click(p, 'Pausieren', { exact: true })
    await p.getByText(/Angefangene Standard-Lektion/).waitFor()
    const before = await state(p)
    await click(p, 'Trompete', { exact: true }); await title(p, 'Kannst du schon Noten lesen?')
    await click(p, 'Nein, noch nicht'); await title(p, 'Deine ersten Töne')
    ok((await p.locator('.step-list li').count()) === 6, 'ohne Vorkenntnisse sind es sechs Schritte')
    await click(p, 'Lektion starten'); await title(p, 'Stehen, halten, atmen'); await click(p, 'Verstanden, weiter'); await title(p, 'Drei Griffe')
    await p.reload(); await title(p, 'Drei Griffe')
    await click(p, 'Lektion verlassen')
    await p.getByText('Angefangene Lektion, Schritt 2 von 6').waitFor()
    await click(p, 'Kompetenzen'); await p.locator('.cells').waitFor()
    ok((await p.locator('.cell').count()) === 8, 'An der Trompete sind es acht Kreise')
    await click(p, 'Repertoire'); await title(p, 'Das gibt es für die Trompete noch nicht')
    await click(p, 'Zum Klavier wechseln'); await p.getByRole('heading', { name: 'Repertoire' }).waitFor()
    await click(p, 'Heute'); await p.getByText(/Angefangene Standard-Lektion/).waitFor()
    const after = await state(p)
    for (const k of ['running', 'skills', 'pieces', 'sessions', 'focus', 'noteStats']) ok(JSON.stringify(after[k]) === JSON.stringify(before[k]), `${k} hat sich verändert`)
    ok(after.trumpet.trial.step === 1 && after.instrument === 'piano', JSON.stringify(after.trumpet))
    await click(p, 'Trompete', { exact: true }); await p.getByText('Angefangene Lektion, Schritt 2 von 6').waitFor()
    return p
  },
  async 'Trompete: erste Lektion ohne Mikrofon'() {
    const p = await open(horn(true), { name: 'home' }, { speed: 4 })
    ok((await p.locator('.step-list li').count()) === 5, 'wer Noten liest, bekommt fünf Schritte')
    await click(p, 'Lektion starten'); await click(p, 'Verstanden, weiter'); await title(p, 'Drei Griffe')
    // Die ersten drei mit Hilfe, dann eine falsche Antwort: Sie zeigt den richtigen Griff und kommt am Ende noch einmal
    for (let i = 0; i < 3; i++) { await answer(p); await click(p, 'Weiter', { exact: true }) }
    const name = await answer(p, false)
    await p.locator('.tromp.no').waitFor(); await p.locator('.tromp:not(.no)').waitFor()
    ok((await shown(p)) === `Griff: ${{ '': 'ohne Ventil', 13: 'mit 1 und 3', 12: 'mit 1 und 2' }[GRIP[name]]}`, await shown(p))
    await click(p, 'Weiter', { exact: true })
    for (let i = 0; i < 5; i++) { await answer(p); await click(p, 'Weiter', { exact: true }) }
    await p.getByText('4 von 5 auf Anhieb').waitFor(); await p.locator('.finished .btn.primary').click()
    await title(p, 'Der erste Ton'); await click(p, 'C anhören'); await click(p, 'Ein Ton kam heraus, weiter')
    for (const [name, next] of [['Drei Töne', 'Deine erste Melodie'], ['Deine erste Melodie', 'Erste Lektion geschafft']]) {
      await title(p, name); await p.waitForSelector('.now')
      ok(!(await p.locator('.keys').count()), 'An der Trompete sind Klaviertasten zu sehen')
      const n = await p.evaluate(() => window.__score().length)
      for (let i = 0; i < n; i++) await click(p, 'Gespielt, weiter')
      await p.locator('.result .card-btn:nth-child(3)').click()
      await p.locator('.result').getByRole('button', { name: 'Ich bin bereit' }).click(); await p.waitForSelector('.stage')
      await p.locator('.result .card-btn').first().waitFor({ timeout: 15000 })
      await p.locator('.result .card-btn:nth-child(3)').click()
      await p.locator('.result .btn.primary').last().click()
      await title(p, next)
    }
    ok((await p.locator('.griff').count()) === 3 && (await p.locator('.griff .ab').count()) === 4, 'Griffe auf der Schlussseite stimmen nicht')
    const s = await state(p)
    ok(s.topics['t-probe'] && s.quests.list.find((q) => q.id === 'lesson')?.claimed !== false, JSON.stringify(s.quests))
    // Danach plant die App, und zwar mit Station 1
    await click(p, 'Fertig'); await title(p, 'Haltung und Atmung'); await p.getByRole('radio', { name: /Standard/ }).waitFor()
    return p
  },
  async 'Mikrofon: Ansetzen und Halten zählen Töne'() {
    const p = await open(listening(horned()), { name: 'topic', id: 't-erster-ton', depth: 1 }, { mic: true })
    const jump = async (id, n) => { await visit(p, { name: 'topic', id, depth: 1 }); for (let i = 0; i < n; i++) await click(p, 'Schritt überspringen') }
    await jump('t-erster-ton', 1); await title(p, 'Dreimal ansetzen'); await p.waitForSelector('.mic-chip.on')
    // Ein D zählt als Fehlversuch, ein abgebrochener Ton auch; C und G zählen beide, ein langer Ton nur einmal
    await p.evaluate(() => window.horn([{ m: 60, t: 0.3, d: 1 }, { m: 58, t: 1.9, d: 0.5 }, { m: 58, t: 2.9, d: 2.4 }, { m: 65, t: 5.9, d: 1 }, { m: 58, t: 7.5, d: 1, cents: 35 }]))
    await p.getByText(/Setz neu an\./).waitFor({ timeout: 3000 })
    await p.getByText('Der Ton brach gleich wieder ab.', { exact: false }).waitFor({ timeout: 3000 })
    await title(p, '3 Töne mit 5 Versuchen'); await p.getByRole('button', { name: 'Mikrofon lag falsch' }).waitFor()
    await jump('t-halten', 1); await title(p, 'Vier Schläge'); await p.waitForSelector('.mic-chip.on')
    // Zwei Töne reichen für vier Schläge bei 66, der dritte bricht nach einem ab
    await p.evaluate(() => window.horn([{ m: 58, t: 0.3, d: 4 }, { m: 58, t: 5, d: 4.2 }, { m: 58, t: 10, d: 1 }]))
    await p.getByText(/^Schlag 3 von 4/).waitFor({ timeout: 4000 }); await p.getByText('Ganz gehalten, und die Höhe blieb ruhig.', { exact: false }).waitFor({ timeout: 3000 })
    await title(p, '2 von 3 Tönen ganz gehalten'); await p.getByText(/schwankte um \d+ Cent\. Bei deinem Stand gelten bis 35 Cent als ruhig/).waitFor()
    // Wer der Messung nicht traut, schätzt sich selbst ein
    await click(p, 'Mikrofon lag falsch'); await p.locator('.result .card-btn:nth-child(3)').click(); await title(p, 'Lippen ausruhen')
    ok((await p.evaluate(() => performance.now())) > 0 && Object.keys((await state(p)).noteStats).length === 0, 'Trompete schreibt in die Notenstatistik des Klaviers')
    return p
  },
  async 'Mikrofon: Test an der Trompete'() {
    const p = await open(listening(near(horned(), 't-ton')), { name: 'test', id: 't-ton' }, { mic: true })
    await click(p, 'Test beginnen')
    for (let i = 0; i < 6 && !(await p.locator('.scores').count()); i++) {
      if (await p.locator('.ton').count()) {
        ok(!(await p.getByRole('button', { name: 'C', exact: true }).count()), 'Im Test lässt sich der Ton vorher anhören')
        await p.waitForSelector('.mic-chip.on')
        // Lange Töne müssen zwei Schläge halten, beim Ansetzen reicht ein kurzer
        const d = (await p.getByRole('button', { name: 'Ohne Mikrofon' }).count()) ? 2.3 : 0.9
        await p.evaluate((d) => window.horn(Array.from({ length: 5 }, (_, k) => ({ m: 58, t: 0.3 + k * (d + 0.6), d }))), d)
        await p.locator('.finished').waitFor({ timeout: 18000 })
        ok(!(await p.getByRole('button', { name: 'Noch einmal' }).count()), 'Im Test gibt es keine Wiederholung')
        await p.locator('.finished .btn.primary').click()
      } else if (await p.getByRole('button', { name: 'Los', exact: true }).count()) {
        await click(p, 'Los', { exact: true }); await p.locator('.result .card-btn:nth-child(3)').click({ timeout: 60000 })
      } else await p.waitForTimeout(300)
    }
    await title(p, 'Stufe 1 geschafft')
    const s = await state(p)
    ok(s.skills['t-ton'].level === 1 && s.skills['t-ton'].points === 0, JSON.stringify(s.skills['t-ton']))
    return p
  },
  ...Object.fromEntries([['Express', 'express', []], ['Standard', 'standard', ['t-haltung', 't-summen', 'u1-3']], ['In-Depth', 'deep', ['t-haltung', 'u1-3', 'gehoer-1']]].map(([name, mode, topics]) => [`Trompete: ${name}-Lektion von Anfang bis Ende`, async () => {
    const start = { ...at(4), ...horned(topics), skills: { ...at(4).skills, rhythmus: { level: 0, points: 20, last: 0, tries: 0 }, gehoer: { level: 0, points: 10, last: 0, tries: 0 } } }
    const p = await open(start, { name: 'home' }, { speed: 20 })
    await p.getByRole('radio', { name: new RegExp(name) }).click(); await click(p, 'Lektion starten')
    const { blocks } = (await state(p)).trumpet.running
    ok(blocks.every((b) => b.type !== 'piece'), 'Stück in der Trompetenlektion')
    await until(p, '.finale', { secs: 100 })
    const { s, li } = await endOfFlight(p, name)
    ok(s.sessions.length === 1 && s.sessions[0].mode === mode && s.sessions[0].on === 'trumpet' && s.trumpet.running === null, JSON.stringify(s.sessions))
    ok(li.some((x) => x.id === 't-ton') && s.skills['t-ton'].points > 0, 'Ton und Ansatz hat nichts dazugewonnen')
    for (const id of ['noten', 'technik', 'haende', 'akkorde', 'repertoire']) ok(JSON.stringify(s.skills[id]) === JSON.stringify(start.skills[id]), `${id} hat sich an der Trompete verändert`)
    ok(Object.keys(s.pieces).length === Object.keys(start.pieces).length, 'Stückstände haben sich verändert')
    await click(p, 'Weiter'); await title(p, 'Lektion abgeschlossen'); await click(p, 'Fertig')
    await p.getByRole('button', { name: 'Lektion starten' }).waitFor()
    return p
  }])),
  async 'Trompete: Voller Kreis, Notenflug und Test'() {
    const full = { ...near(horned(['t-haltung', 'u1-3', 'gehoer-1']), 't-ton', 95) }
    for (const size of [[1180, 820], [820, 1180], [390, 844], [800, 480]]) {
      const p = await open(ending(full, 'standard'), { name: 'session' }, { size, speed: 4 })
      await click(p, 'Abschließen')
      const { li } = await endOfFlight(p, `Trompete ${size.join('x')}`)
      ok(li.find((x) => x.id === 't-ton')?.test, 'voller Kreis ohne Testknopf'); await noOverflow(p, `Notenflug ${size}`)
      if (size[0] !== 800) { await close(p); continue }
      await click(p, 'Test starten'); await title(p, 'Ton und Ansatz, Stufe 1')
      return p
    }
  },
  async 'Trompete: Kreise, blasse Kompetenzen und eigener Schwerpunkt'() {
    const p = await open(horned(['t-haltung'], { focus: 'akkorde' }), { name: 'skills' }, { speed: 4 })
    await p.getByRole('button', { name: /^Griffe und Noten, kommt später/ }).click(); await title(p, 'Griffe und Noten')
    ok(!(await p.getByRole('button', { name: /Jetzt üben|Schwerpunkt/ }).count()), 'Eine blasse Kompetenz lässt sich üben')
    await p.goBack(); await p.getByRole('button', { name: /^Gehör, Stufe 0/ }).click(); await title(p, 'Gehör')
    await p.getByText('Die Stufen 3 bis 5 übst du am Klavier.').waitFor()
    await click(p, 'Als Schwerpunkt'); await click(p, 'Heute'); await p.getByText('Schwerpunkt Gehör').waitFor()
    const s = await state(p)
    ok(s.trumpet.focus === 'gehoer' && s.focus === 'akkorde', `Trompete ${s.trumpet.focus}, Klavier ${s.focus}`)
    // Freies Üben füllt den Kreis sofort
    await visit(p, { name: 'topic', id: 't-haltung', depth: 1 }); await until(p, '.finished.big')
    await click(p, /Sitzt/); await p.locator('.finished.big').waitFor({ state: 'detached' })
    // Nach dem Wechsel führt „Zurück“ nicht zu einer Kompetenz, die es am Klavier nicht gibt
    await visit(p, { name: 'skill', id: 't-ton' }); await title(p, 'Ton und Ansatz')
    await visit(p, { name: 'home' }); await click(p, 'Klavier', { exact: true }); await p.goBack()
    await p.locator('.cells').waitFor(); ok((await p.locator('.cell').count()) === 12, 'Am Klavier sind es zwölf Kreise')
    return p
  },
  async 'Trompete: Lektion übersteht Wechsel und Neustart'() {
    const p = await open({ ...at(3), ...horned(['t-haltung']) }, { name: 'home' })
    await click(p, 'Lektion starten'); await p.locator('.lesson-bar').waitFor(); await click(p, 'Schritt überspringen')
    const mine = (await state(p)).trumpet.running
    await click(p, 'Lektion pausieren oder beenden'); await click(p, 'Pausieren', { exact: true })
    await click(p, 'Klavier', { exact: true }); await click(p, 'Lektion starten'); await p.locator('.s-top').waitFor()
    const piano = (await state(p)).running
    ok(piano && piano.blocks.every((b) => !b.skill.startsWith('t-')), 'Trompete in der Klavierlektion')
    await click(p, 'Lektion pausieren oder beenden'); await click(p, 'Pausieren', { exact: true })
    await click(p, 'Trompete', { exact: true }); await p.reload()
    await click(p, 'Weitermachen'); await p.locator('.lesson-bar').waitFor()
    const s = await state(p)
    ok(mine.index + mine.step > 0 && s.trumpet.running.index === mine.index && s.trumpet.running.step === mine.step && JSON.stringify(s.trumpet.running.blocks) === JSON.stringify(mine.blocks), 'Trompetenlektion verändert')
    ok(JSON.stringify(s.running.blocks) === JSON.stringify(piano.blocks), 'Klavierlektion verändert')
    return p
  },
  async 'Trompete: Hinweis nach drei Express-Lektionen'() {
    const sessions = [4, 3, 2, 1].map((i) => ({ at: Date.now() - i * DAY, mode: 'express', seconds: 900, xp: 50, ...(i < 4 ? { on: 'trumpet' } : {}) }))
    const p = await open(horned(['t-haltung'], { sessions }), { name: 'home' })
    await p.getByText('3 Express-Lektionen in Folge.').waitFor()
    ok(!(await p.getByText('Repertoire kommen').count()), 'Der Hinweis nennt Repertoire, das es noch nicht gibt')
    await click(p, 'Klavier', { exact: true }); await p.getByRole('radio', { name: /Express/ }).waitFor()
    ok(!(await p.getByText('Express-Lektionen in Folge.').count()), 'Trompetenlektionen zählen am Klavier mit')
    return p
  },
  async 'Trompete: eigene Stimmung, Klavier bleibt'() {
    const p = await open(horn(false), { name: 'settings' })
    await p.getByText('Stimmung der Trompete').waitFor()
    await click(p, 'Stimmung erhöhen')
    const s = await state(p)
    ok(s.trumpet.a4 === 440.5 && s.settings.a4 === 440, `Trompete ${s.trumpet.a4}, Klavier ${s.settings.a4}`)
    ok(!(await p.getByRole('button', { name: 'Einstufung wiederholen' }).count()), 'Einstufung gibt es nur am Klavier')
    await p.getByText('VSCO 2 Community Edition').waitFor()
    return p
  },
  async 'Trompete: Stand aus der Klavierzeit wird übernommen'() {
    const { trumpet: _, instrument: __, ...old } = { ...at(4), xp: 777, version: 2 }
    const p = await open(old, null, { key: PIANO })
    await p.getByRole('button', { name: 'Lektion starten' }).waitFor()
    const s = await state(p)
    ok(s.version === 3 && s.instrument === 'piano' && s.xp === 777 && JSON.stringify(s.skills) === JSON.stringify(old.skills), 'Klavierstand hat sich verändert')
    ok(!(await p.evaluate(() => document.documentElement.classList.contains('horn'))), 'Das Klavier trägt das Aussehen der Trompete')
    const keep = await p.evaluate(([a, b]) => [JSON.parse(localStorage.getItem(a)).version, JSON.parse(localStorage.getItem(b)).version], [PIANO, KEY])
    ok(keep.join() === '2,3', `Sicherung ${keep}`)
    return p
  },
  async 'Trompete: passt auf jeden Schirm'() {
    for (const size of [[1180, 820], [820, 1180], [390, 844], [800, 480]]) {
      const p = await open(horn(false, 1), lesson, { size })
      await p.locator('.tromp svg').waitFor(); await noOverflow(p, `Griffe ${size}`)
      const h = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight)
      ok(h <= 0, `Griffe ${size}: ${h}px zu hoch`)
      for (const v of [1, 2, 3]) { const b = await valve(p, v).boundingBox(); ok(b.width >= 44 || v === 2, `Ventil ${v} ist bei ${size} nur ${b.width}px breit`); ok(b.x >= 0 && b.x + b.width <= size[0] && b.y + 60 < size[1], `Ventil ${v} liegt bei ${size} außerhalb`) }
      if (p.errs.length) return p
      await p.context().close()
    }
    // Übersichten und die neuen Übungen
    const full = near(horned(['t-haltung', 't-summen', 'u1-3']), 't-ton', 60)
    const views = ['home', 'skills', 'progress', 'settings'].map((name) => ({ name })).concat(['t-ton', 't-zunge', 'rhythmus'].map((id) => ({ name: 'skill', id })), [{ name: 'topic', id: 't-summen' }, { name: 'train', id: 't-ton' }])
    for (const size of [[1180, 820], [820, 1180], [390, 844], [360, 640], [800, 480]]) {
      const p = await open(full, views[0], { size })
      for (const v of views) { await visit(p, v); await p.waitForTimeout(60); await noOverflow(p, `${v.name} ${v.id ?? ''} ${size}`) }
      if (size[1] >= 480 && size[0] !== 360) for (const [id, n] of [['t-haltung', 1], ['t-summen', 2], ['t-erster-ton', 1], ['t-halten', 1]]) {
        await visit(p, { name: 'topic', id, depth: 1 }); for (let i = 0; i < n; i++) await click(p, 'Schritt überspringen')
        await noOverflow(p, `${id} ${size}`)
        const h = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight)
        ok(h <= 0, `${id} ${size}: ${h}px zu hoch`)
      }
      if (p.errs.length) return p
      await p.context().close()
    }
  },
}
