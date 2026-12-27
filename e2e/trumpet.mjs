/* Browsertests der Trompete: Umschalter, erste Lektion mit und ohne Mikrofon, Einstellungen.
   Die nachgebildeten Töne sind Aufnahmen einer Trompete, notiert c' (60) klingt als b (58). */
import { ok, base, at, horn, listening, KEY, PIANO, open, state, click, title, noOverflow } from './helpers.mjs'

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
    ok(s.topics['t-probe'] && s.trumpet.running === null && s.trumpet.begun, JSON.stringify(s.trumpet))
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
    await click(p, 'Kompetenzen'); await title(p, 'Das gibt es für die Trompete noch nicht')
    await click(p, 'Zum Klavier wechseln'); await p.locator('.cells').waitFor()
    await click(p, 'Heute'); await p.getByText(/Angefangene Standard-Lektion/).waitFor()
    const after = await state(p)
    for (const k of ['running', 'skills', 'pieces', 'sessions', 'focus', 'noteStats']) ok(JSON.stringify(after[k]) === JSON.stringify(before[k]), `${k} hat sich verändert`)
    ok(after.trumpet.running.step === 1 && after.instrument === 'piano', JSON.stringify(after.trumpet))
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
    await click(p, 'Fertig'); await p.getByText('Schon geschafft').waitFor()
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
  },
}
