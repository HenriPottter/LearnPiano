/* Browsertests der Trompete: Umschalter, erste und geplante Lektionen mit und ohne Mikrofon, Kreise, Einstellungen.
   Die nachgebildeten Töne sind Aufnahmen einer Trompete, notiert c' (60) klingt als b (58). */
import { gripOf, HIGHEST, LOWEST, withGrip } from '../src/music/trumpet.ts'
import { HORN_TOPICS } from '../src/content/skills.ts'
import { DAY, ok, base, at, near, ready, horn, horned, ending, listening, KEY, PIANO, open, close, visit, state, click, title, noOverflow, act, asked, until, endOfFlight } from './helpers.mjs'

const lesson = { name: 'session' }
const valve = (p, v) => p.getByRole('button', { name: `Ventil ${v}` })
const down = (p) => p.locator('.tromp [aria-pressed]').evaluateAll((b) => b.map((x, i) => (x.getAttribute('aria-pressed') === 'true' ? i + 1 : '')).join(''))
const shown = (p) => p.locator('.tromp').getAttribute('aria-label')
const GRIP = { C: '', D: '13', E: '12' }
/** Alles bis „F und G“ */
const FIRST = ['t-haltung', 't-summen', 't-erster-ton', 't-halten', 't-ventile', 't-cde', 't-fg']
/** Alles vor „Mit dem Klavier zusammen“ */
const SONGS = HORN_TOPICS.filter((t) => t.id !== 't-klavier').map((t) => t.id)
/** Zählt die Töne, die die App selbst abspielt; das nachgebildete Mikrofon hat seinen eigenen Klang mit einer Endlosschleife */
const listenIn = (p) => p.evaluate(() => {
  const start = AudioBufferSourceNode.prototype.start
  window.played = 0
  AudioBufferSourceNode.prototype.start = function (...a) { if (!window.micAudio?.has(this.context)) window.played++; return start.apply(this, a) }
})
const played = (p) => p.evaluate(() => { const n = window.played; window.played = 0; return n })
/** Beantwortet die Frage im Griff-Trainer: richtig oder mit einem Ventil zu viel oder zu wenig */
async function grab(p, right = true) {
  const want = await asked(p)
  const g = right ? want : want.includes('2') ? want.replace('2', '') : [...want, '2'].sort().join('')
  for (const v of g) await valve(p, v).dispatchEvent('pointerdown')
  await click(p, 'Fertig')
  return want
}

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
  async 'Mikrofon: gleicher Griff, anderer Ton'() {
    const p = await open(listening(horned(FIRST)), { name: 'topic', id: 't-wechsel', depth: 1 }, { mic: true })
    await click(p, 'Verstanden, weiter'); await title(p, 'Dreimal C'); await p.waitForSelector('.mic-chip.on')
    // Statt C kommt G: gleicher Griff. Statt C kommt D: anderer Griff, und die App sagt nur, welcher zu C gehört
    await p.evaluate(() => window.horn([{ m: 65, t: 0.3, d: 0.9 }, { m: 60, t: 3.2, d: 0.9 }]))
    await p.getByText('Das klingt wie G. Dieser Ton hat denselben Griff, liegt aber höher. Lass die Lippen lockerer.').waitFor({ timeout: 4000 })
    await p.getByText('Das klingt wie D. Für C: Kein Ventil drücken.').waitFor({ timeout: 5000 })
    ok(await p.locator('.drill-top .num').innerText() === '0/3', 'Ein anderer Ton zählt als C')
    await p.evaluate(() => window.horn([0, 1, 2].map((k) => ({ m: 58, t: 0.3 + k * 1.5, d: 0.9 }))))
    await title(p, '3 Töne mit 5 Versuchen'); await p.locator('.finished .btn.primary').click()
    // Statt G kommt C: gleicher Griff, diesmal zu tief
    await title(p, 'Dreimal G'); await p.waitForSelector('.mic-chip.on')
    await p.evaluate(() => window.horn([{ m: 58, t: 0.3, d: 0.9 }]))
    await p.getByText('Das klingt wie C. Dieser Ton hat denselben Griff, liegt aber tiefer. Spann die Lippen fester').waitFor({ timeout: 4000 })
    return p
  },
  async 'Mikrofon: Stimmanzeige nennt jeden Ton'() {
    const p = await open(listening(horned(FIRST)), { name: 'tool', id: 'tuner' }, { mic: true })
    await p.waitForSelector('.mic-chip.on'); await p.getByText('Blas einen Ton und halt ihn.').waitFor()
    ok((await shown(p)) === 'Trompete', `vor dem ersten Ton: ${await shown(p)}`)
    await p.evaluate(() => window.horn([{ m: 60, t: 0.3, d: 1.5, cents: 30 }, { m: 71, t: 3, d: 1.5 }]))
    await p.getByText('Das klingt wie D, das geht mit 1 und 3.').waitFor({ timeout: 4000 }); ok((await shown(p)) === 'Griff: mit 1 und 3', await shown(p))
    // Klingend h' ist notiert cis'', also mit 1 und 2 und nicht mit dem Griff des tiefen Cis
    await p.getByText('Das klingt wie Cis, das geht mit 1 und 2.').waitFor({ timeout: 5000 })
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
    await click(p, 'Repertoire'); await p.getByText('9 Stücke, alle offen. Das Rohr zeigt').waitFor()
    await click(p, 'Heute'); await click(p, 'Klavier', { exact: true }); await p.getByText(/Angefangene Standard-Lektion/).waitFor()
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
  async 'Trompete: Lektion mit Stück aus dem Repertoire'() {
    const start = { ...at(4), ...horned(SONGS), skills: { ...at(4).skills, 't-griffe': { level: 1, points: 0, last: 0, tries: 0 } } }
    const p = await open(start, { name: 'home' }, { speed: 20 })
    await p.getByRole('radio', { name: /Express/ }).click(); await click(p, 'Lektion starten')
    const { blocks } = (await state(p)).trumpet.running
    const i = blocks.findIndex((b) => b.type === 'piece')
    ok(i > 0, `kein Stück in ${blocks.map((b) => b.id)}`)
    // Bis zum Stück spielen, dort ein anderes wählen
    const end = Date.now() + 60000
    while ((await state(p)).trumpet.running.index < i) { ok(Date.now() < end, 'Stück nicht erreicht'); await act(p) }
    await click(p, 'Anderes Stück'); await p.getByRole('dialog').getByRole('button', { name: /^Abends am Fluss/ }).click(); await title(p, 'Abends am Fluss')
    const b = (await state(p)).trumpet.running.blocks[i]
    ok(b.piece === 't-fluss' && !b.also, JSON.stringify(b))
    await until(p, '.finale', { secs: 60 })
    const s = await state(p)
    ok(s.trumpet.pieces['t-fluss']?.stars === 3 && s.skills['t-repertoire'].points > 0, JSON.stringify([s.trumpet.pieces, s.skills['t-repertoire']]))
    ok(JSON.stringify(s.pieces) === JSON.stringify(start.pieces) && JSON.stringify(s.skills.repertoire) === JSON.stringify(start.skills.repertoire), 'Das Repertoire am Klavier hat sich verändert')
    return p
  },
  async 'Trompete: Stück mit Klavierbegleitung'() {
    const p = await open(horned(SONGS), { name: 'library' }, { speed: 10 })
    ok((await p.locator('main button.piece').count()) === 9, `${await p.locator('main button.piece').count()} Stücke`)
    await click(p, /Hänschen klein/); await title(p, 'Hänschen klein'); await p.waitForSelector('.now')
    ok(!(await p.locator('.keys').count()) && !(await p.getByRole('button', { name: /Hand/ }).count()), 'Klaviertasten oder Handwahl an der Trompete')
    ok(!(await p.locator('.p-sheet .vf-annotation').count()), 'Fingersätze vom Klavier stehen über den Noten und sehen aus wie Ventile')
    const piano = p.getByRole('checkbox', { name: 'Klavier spielt mit' })
    ok(await piano.isChecked(), 'Ohne Mikrofon begleitet das Klavier von selbst')
    const all = await p.evaluate(() => window.__score().length)
    await listenIn(p)
    // Üben: Das Klavier geht Ton für Ton mit
    for (let i = 0; i < 4; i++) await click(p, 'Gespielt, weiter')
    await p.waitForTimeout(100); ok((await played(p)) > 0, 'Beim Üben schweigt das Klavier')
    // Im Tempo ohne Metronom: nur das Klavier, die Melodie bleibt dir überlassen
    await click(p, 'Im Tempo spielen'); await p.waitForTimeout(100); await played(p)
    await click(p, 'Start', { exact: true }); await p.getByText('Wie lief es?').waitFor({ timeout: 20000 })
    const duo = await played(p)
    ok(duo > 3 && duo < all, `${duo} Klaviertöne bei ${all} Tönen der Trompete`)
    await p.locator('.result .card-btn:nth-child(3)').click()
    await piano.uncheck(); await played(p); await click(p, 'Start', { exact: true }); await p.getByText('Wie lief es?').waitFor({ timeout: 20000 })
    ok((await played(p)) === 0, 'Das Klavier spielt, obwohl es aus ist')
    // Anhören: Melodie, auf Wunsch mit Klavier
    await click(p, 'Anhören', { exact: true }); await played(p)
    await click(p, 'Start', { exact: true }); await p.getByRole('button', { name: 'Start', exact: true }).waitFor({ timeout: 20000 })
    ok((await played(p)) === all, 'Ohne Klavier erklingt genau die Melodie')
    await piano.check(); await played(p); await click(p, 'Start', { exact: true }); await p.getByRole('button', { name: 'Start', exact: true }).waitFor({ timeout: 20000 })
    ok((await played(p)) === all + duo, 'Mit Klavier erklingt beides')
    const s = await state(p)
    ok(s.trumpet.pieces['t-haenschen'] && !Object.keys(s.pieces).length, JSON.stringify([s.trumpet.pieces, s.pieces]))
    // Ein Klavierstück gibt es an der Trompete nicht
    await visit(p, { name: 'piece', id: 'chopin-7' }); await p.getByText('9 Stücke, alle offen.').waitFor()
    return p
  },
  async 'Musikstunde: Zeit je Instrument und Hinweis nach vier Tagen'() {
    const ago = (n) => { const d = new Date(Date.now() - n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
    const s = horned(SONGS)
    const both = (n) => ({ ...s, instrument: 'piano', activity: { [ago(n)]: 1800, [ago(1)]: 1200 }, trumpet: { ...s.trumpet, begun: ago(n), activity: { [ago(n)]: 600 }, pieces: { 't-stufen': { stars: 3, accuracy: 95, tempo: 100, plays: 1, last: 5, due: '2099-01-01', interval: 4 } } } })
    const three = await open(both(3), { name: 'home' }); await title(three, 'Tagesaufgaben')
    ok(!(await three.getByRole('button', { name: 'Zur Trompete' }).count()), 'Hinweis schon am dritten Tag'); await close(three)
    const p = await open(both(4), { name: 'home' })
    ok(/Musikstunde/.test(await p.title()), await p.title())
    await p.getByText('Trompete zuletzt vor 4 Tagen.').waitFor(); await click(p, 'Zur Trompete')
    ok((await state(p)).instrument === 'trumpet' && !(await p.getByText(/zuletzt vor/).count()), 'Wechsel über den Hinweis')
    await visit(p, { name: 'progress' }); await title(p, 'Fortschritt')
    const text = (await p.locator('main').innerText()).replace(/\s+/g, ' ')
    for (const t of ['50 Minuten in 14 Tagen', 'Klavier 40', 'Trompete 10', '40 Min. davon am Klavier', '10 Min. davon an der Trompete', '1 von 9 Stücken', 'von 5 Griffen sicher']) ok(text.includes(t), `„${t}“ fehlt: ${text.slice(0, 500)}`)
    // Saite und Rohr hängen aneinander, ihre Längen verhalten sich wie die Minuten: 20 und 10, am anderen Tag nur 20 am Klavier
    const bars = () => p.evaluate(() => [...document.querySelectorAll('.chart svg > g')].filter((g) => g.querySelector('.kern, .rohr')).map((g) => ['.kern', '.rohr .r1'].map((s) => { const b = g.querySelector(s)?.getBBox(); return b ? [b.y, b.y + b.height] : null })))
    for (const on of ['trumpet', 'piano']) {
      if (on === 'piano') { await visit(p, { name: 'home' }); await click(p, 'Klavier'); await visit(p, { name: 'progress' }); await title(p, 'Fortschritt') }
      const [[string, tube], [alone, none]] = await bars()
      const min = (alone[1] - alone[0]) / 20
      ok(none === null && Math.abs(string[1] - string[0] - 20 * min) <= 1.1 && Math.abs(tube[1] - string[0] - 30 * min) <= 0.1 && Math.abs(tube[0] - string[1] - 2) <= 0.1, `${on}: ${JSON.stringify([string, tube, alone, none])}`)
      ok(await p.evaluate(() => getComputedStyle(document.querySelector('.chart .rohr .r2')).stroke !== 'none' && getComputedStyle(document.querySelector('.teile .als-trumpet')).backgroundImage !== getComputedStyle(document.querySelector('.teile .als-piano')).backgroundImage), `${on}: Rohr und Saite sehen gleich aus`)
    }
    await p.getByText('Als Tabelle').click(); ok((await p.locator('.chart th').allInnerTexts()).join() === 'Tag,Minuten,Klavier,Trompete', 'Spalten der Tabelle')
    return p
  },
  async 'Mikrofon: Klavier und Mikrofon nie zugleich'() {
    const p = await open((() => { const s = listening(horned(SONGS)); return { ...s, settings: { ...s.settings, headphones: true } } })(), { name: 'piece', id: 't-stufen' }, { mic: true })
    await p.waitForSelector('.mic-chip.on'); await p.waitForSelector('.now'); await listenIn(p)
    const piano = p.getByRole('checkbox', { name: 'Klavier spielt mit' })
    ok(!(await piano.isChecked()), 'Mit Mikrofon ist das Klavier an')
    const song = async () => {
      await click(p, 'Im Tempo spielen'); await p.waitForTimeout(200)
      const end = await p.evaluate(async () => {
        const seq = window.__score(), beat = 60 / window.__score.def.tempo
        await window.horn([...new Set(seq.map((n) => n.midi))].map((m) => ({ m, t: 0, d: 0.06, v: 0 })))
        window.played = 0
        ;[...document.querySelectorAll('.p-tools button')].find((b) => b.textContent.trim() === 'Start').click()
        const from = 0.12 + 4 * beat
        // Nur bis zum letzten Ton zählen, danach kommt der Erfolgston
        setTimeout(() => { window.during = window.played }, (from + (seq.at(-1).start / 960) * beat) * 1000)
        await window.horn(seq.map((n) => ({ m: n.midi, t: from + (n.start / 960) * beat, d: (n.dur / 960) * beat })))
        return from + ((seq.at(-1).start + seq.at(-1).dur) / 960) * beat
      })
      await p.locator('.result h3').waitFor({ timeout: end * 1000 + 6000 })
      ok(/gespielt/.test(await p.locator('.result h3').innerText()), `Bewertung: ${await p.locator('.result').innerText()}`)
      return p.evaluate(() => window.during)
    }
    ok((await song()) === 0, 'Das Klavier spielt in das Mikrofon')
    // Der Schalter lässt wählen: Klavier statt Mikrofon, nur für dieses Stück
    await piano.click(); await title(p, 'Klavier oder Mikrofon'); await click(p, 'Mit Mikrofon'); ok(!(await piano.isChecked()), 'Klavier ist trotzdem an')
    await piano.click(); await click(p, 'Mit Klavier'); await p.locator('.mic-chip:not(.on)').waitFor()
    ok(await piano.isChecked() && (await state(p)).settings.useMic, 'Klavier fehlt oder das Mikrofon ist ganz abgeschaltet')
    await p.evaluate(() => { window.played = 0 }); await click(p, 'Start', { exact: true })
    await p.getByText('Wie lief es?').waitFor({ timeout: 40000 }); ok((await played(p)) > 3, 'Ohne Mikrofon fehlt das Klavier')
    await p.locator('.result .card-btn:nth-child(3)').click()
    await piano.uncheck(); await p.waitForSelector('.mic-chip.on'); ok(!(await piano.isChecked()), 'Klavier spielt neben dem Mikrofon')
    return p
  },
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
    await p.getByRole('button', { name: /^Ausdruck, kommt später/ }).click(); await title(p, 'Ausdruck')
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
  async 'Trompete: Station 2 ohne Mikrofon'() {
    const p = await open(horned(FIRST.slice(0, 4)), { name: 'skill', id: 't-griffe' }, { speed: 20 })
    await click(p, 'Neues Thema'); await title(p, 'Die drei Ventile')
    for (const id of ['t-ventile', 't-cde', 't-fg', 't-noten', 't-wechsel']) {
      await visit(p, { name: 'topic', id, depth: 3 })
      await until(p, '.finished.big', { secs: 60 }).catch((e) => { throw new Error(`${id}: ${e.message}`) })
      ok(!(await p.locator('.keys').count()), `${id}: Klaviertasten`)
      await click(p, /Sitzt/); await p.locator('.finished.big').waitFor({ state: 'detached' })
    }
    const s = await state(p)
    for (const id of ['t-ventile', 't-cde', 't-fg', 't-noten', 't-wechsel']) ok(s.topics[id]?.depth === 3, `${id} ${JSON.stringify(s.topics[id])}`)
    ok(s.skills['t-griffe'].points > 0 && Object.keys(s.trumpet.noteStats).length === 5 && Object.keys(s.noteStats).length === 0, JSON.stringify(s.trumpet.noteStats))
    return p
  },
  async 'Trompete: Themen ohne Lesehilfen'() {
    const s = horned(FIRST.slice(0, 5))
    const p = await open(s, { name: 'topic', id: 't-cde' })
    const steps = () => p.locator('.step-list li').allInnerTexts()
    const all = await steps(); ok(all.some((x) => /So stehen sie in den Noten/.test(x)), all.join())
    await p.context().close()
    const q = await open({ ...s, trumpet: { ...s.trumpet, reads: true } }, { name: 'topic', id: 't-cde' }, { speed: 4 })
    const few = await q.locator('.step-list li').allInnerTexts()
    ok(few.length === all.length - 1 && !few.some((x) => /in den Noten/.test(x)), few.join())
    ok((await q.locator('.pickdepth button').first().innerText()).startsWith('5'), 'Zahl der Schritte zählt die Lesehilfe mit')
    await q.locator('.pickdepth button').first().click()
    await title(q, 'Drei Töne, drei Griffe'); ok((await q.locator('.starts .griff').count()) === 3, 'Griffe zu C, D und E fehlen')
    await click(q, 'Verstanden, weiter'); await title(q, 'Greifen ohne Blasen'); await click(q, 'Schritt überspringen'); await title(q, 'Lange Töne')
    return q
  },
  async 'Trompete: Griff-Trainer in Ruhe, nach Noten und auf Zeit'() {
    const p = await open(horned(FIRST), { name: 'training' }, { speed: 4 })
    for (const name of ['Griff-Trainer', 'Griffe auf Zeit', 'Lange Töne', 'Stimmanzeige', 'Grifftabelle', 'Metronom']) await p.getByRole('button', { name: new RegExp(`^${name}`) }).waitFor()
    ok(!(await p.getByText(/Notenjagd|Akkord|Tonleitern/).count()), 'Klavierübungen auf der Trainingsseite der Trompete')
    await click(p, /^Griff-Trainer/); await p.getByText(/geht ohne Ventil|drücken\.$/).first().waitFor()
    for (let i = 0; i < 5; i++) { await grab(p); await p.getByText(/^Richtig, /).waitFor(); await click(p, 'Weiter', { exact: true }) }
    // Eine falsche Antwort zeigt den richtigen Griff und kommt am Ende noch einmal
    const want = await grab(p, false); await p.getByText(/^Noch nicht, /).waitFor(); await p.locator('.tromp.no').waitFor(); await p.locator('.tromp:not(.no)').waitFor()
    ok((await shown(p)) === `Griff: ${withGrip(want)}`, `${await shown(p)} statt ${withGrip(want)}`)
    await until(p, '.finished'); await p.getByText('14 von 15 auf Anhieb').waitFor()
    // Jetzt sitzen alle: Beim nächsten Mal steht höchstens der verpatzte Griff noch einmal vorweg
    await click(p, 'Noch einmal'); ok(/^0\/1[56]$/.test(await p.locator('.drill-top .num').innerText()), await p.locator('.drill-top .num').innerText())
    await p.getByRole('button', { name: 'Note', exact: true }).or(p.getByRole('radio', { name: 'Note', exact: true })).first().click()
    await p.locator('.note-card svg').waitFor(); await grab(p); await p.getByText(/^Richtig, [CDEFG] geht /).waitFor()
    await visit(p, { name: 'tool', id: 'gripsprint' }); await click(p, 'Los'); await p.locator('.note-card svg').waitFor()
    await until(p, '.finished', { secs: 40 })
    const end = await p.locator('.finished').innerText(); ok(/^\d+ Griffe in einer Minute/.test(end), end)
    const got = parseInt(end)
    await p.getByText(`Deine Bestmarke: ${got}`).waitFor(); await click(p, 'Fertig'); await visit(p, { name: 'training' })
    await p.getByText(`Rekord ${got} Griffe`).waitFor()
    const s = await state(p)
    ok(got > 5 && s.highscores.grips === got && s.skills['t-griffe'].points > 0 && !Object.keys(s.noteStats).length, JSON.stringify([got, s.highscores, s.skills['t-griffe']]))
    // Eine Übung vom Klavier gibt es hier nicht, auch nicht nach „Zurück“
    await visit(p, { name: 'tool', id: 'chords' }); await p.getByRole('heading', { name: 'Training' }).waitFor()
    return p
  },
  async 'Trompete: Bedenkzeit läuft ab'() {
    const p = await open(horned([...FIRST, 't-noten']), { name: 'topic', id: 't-noten', depth: 1 }, { speed: 4 })
    for (let i = 0; i < 3; i++) await click(p, 'Schritt überspringen')
    await title(p, 'Mit Bedenkzeit'); await click(p, 'Los')
    await p.locator('.note-card svg').waitFor(); const want = await asked(p)
    await p.getByText(/^Zeit um, [CDEFG] geht /).waitFor({ timeout: 4000 }); ok((await shown(p)) === `Griff: ${withGrip(want)}`, await shown(p))
    // Es geht von allein weiter
    await p.getByText('1/10').waitFor({ timeout: 3000 }); await until(p, '.finished'); await p.getByText('9 von 10 auf Anhieb').waitFor()
    return p
  },
  async 'Trompete: Test für Griffe und Noten'() {
    const p = await open(ready('t-griffe', 0, 'trumpet'), { name: 'test', id: 't-griffe' }, { speed: 10 })
    await click(p, 'Test beginnen')
    let blown = false
    while (!(await p.locator('.scores').count())) {
      // Vorspielen ohne Hilfe: weder Tasten noch ein Griff, der wie die Lösung aussähe
      if (await p.locator('.exam').count()) { blown = true; ok(!(await p.locator('.keys, .tromp').count()), 'Im Test steht der Griff da') }
      await act(p, 3)
    }
    ok(blown, 'Im Test kam nichts zum Spielen'); await title(p, 'Stufe 1 geschafft')
    ok((await state(p)).skills['t-griffe'].level === 1, 'Stufe nicht gutgeschrieben')
    return p
  },
  async 'Trompete: Grifftabelle stimmt für alle Töne'() {
    const p = await open(horned(FIRST), { name: 'tool', id: 'gripchart' })
    const chips = p.locator('.tabelle .chips button')
    ok((await chips.count()) === HIGHEST - LOWEST + 1, `${await chips.count()} Töne`)
    for (let n = LOWEST; n <= HIGHEST; n++) {
      const g = gripOf(n)
      await chips.nth(n - LOWEST).click()
      ok((await shown(p)) === `Griff: ${withGrip(g)}` && (await chips.nth(n - LOWEST).locator('small').innerText()) === (g || '0'), `${n}: ${await shown(p)}`)
      const same = Array.from({ length: HIGHEST - LOWEST + 1 }, (_, i) => LOWEST + i).filter((x) => x !== n && gripOf(x) === g).length
      ok((await p.locator('.tabelle .gleich').count()) === same, `${n}: ${await p.locator('.tabelle .gleich').count()} statt ${same} Töne mit demselben Griff`)
    }
    await chips.nth(1).click(); await p.locator('.tafel b', { hasText: /^G$/ }).waitFor()
    await chips.nth(9).click(); await p.locator('.tafel b', { hasText: 'Dis oder Es' }).waitFor(); await p.locator('.tafel .note-card svg').waitFor()
    return p
  },
  async 'Trompete: neues Thema zu einer bestandenen Stufe'() {
    const s = horned(FIRST.slice(0, 4))
    const p = await open({ ...s, skills: { ...s.skills, 't-ton': { level: 2, points: 0, last: 1, tries: 0 } } }, { name: 'skills' })
    await click(p, /^Ton und Ansatz, Stufe 2, ein neues Thema wartet/); await title(p, 'Ton und Ansatz')
    await click(p, 'Neues Thema'); await title(p, 'Gleicher Griff, anderer Ton')
    return p
  },
  async 'Trompete: Hinweis nach drei Express-Lektionen'() {
    const sessions = [4, 3, 2, 1].map((i) => ({ at: Date.now() - i * DAY, mode: 'express', seconds: 900, xp: 50, ...(i < 4 ? { on: 'trumpet' } : {}) }))
    const p = await open(horned(['t-haltung'], { sessions }), { name: 'home' })
    await p.getByText('3 Express-Lektionen in Folge.').waitFor()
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
    const views = ['home', 'skills', 'library', 'training', 'progress', 'settings'].map((name) => ({ name })).concat(['t-ton', 't-griffe', 't-zunge', 't-repertoire', 't-leiter', 'rhythmus'].map((id) => ({ name: 'skill', id })), [{ name: 'piece', id: 't-saints' }, { name: 'topic', id: 't-summen' }, { name: 'train', id: 't-ton' }], ['grips', 'gripsprint', 'long', 'tuner', 'gripchart'].map((id) => ({ name: 'tool', id })))
    for (const size of [[1180, 820], [820, 1180], [390, 844], [360, 640], [800, 480]]) {
      const p = await open(full, views[0], { size })
      for (const v of views) { await visit(p, v); await p.waitForTimeout(60); await noOverflow(p, `${v.name} ${v.id ?? ''} ${size}`) }
      if (size[1] >= 480 && size[0] !== 360) for (const [id, n] of [['t-haltung', 1], ['t-summen', 2], ['t-erster-ton', 1], ['t-halten', 1], ['t-ventile', 1], ['t-cde', 0], ['t-noten', 1], ['t-wechsel', 1], ['t-stoss', 2], ['t-klavier', 1]]) {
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
