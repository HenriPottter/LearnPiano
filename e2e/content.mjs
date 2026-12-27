/* Browsertests, die alle Themen und alle Tests einmal durchgehen. */
import { HORN_IDS, HORN_TOPICS, lastLevel, SKILL_IDS, skillDef, TOP, TOPICS } from '../src/content/skills.ts'
import { ok, at, horned, ready, open, visit, state, click, noOverflow, act, until } from './helpers.mjs'

export const contentTests = {}
const PARTS = 8
// Alle Schritte aller Themen einmal öffnen, auf mehrere Seiten verteilt
const walk = async (start, topics, least) => {
  const p = await open(start, { name: 'home' }, { speed: 40 })
  let steps = 0
  for (const { id } of topics) {
    await visit(p, { name: 'topic', id, depth: 3 })
    await p.waitForSelector('.lesson-bar')
    while (await p.locator('.lesson-bar').count()) {
      if (await p.locator('.practice, .ex-sheet, .mini-sheet, .rhythm-sheet').count()) await p.waitForSelector('.sheet svg', { timeout: 5000 })
      const name = await p.locator('.step-title').first().innerText()
      ok(name.length > 1, `${id}: Schritt ohne Titel`)
      await noOverflow(p, `${id} ${name}`)
      if (p.errs.length) throw new Error(`${id} „${name}“: ${p.errs[0]}`)
      if (start.instrument === 'trumpet') ok(!(await p.locator('.keys, .harfe').count()), `${id} „${name}“: Klaviertasten an der Trompete`)
      steps++
      // Spielschritte öffnen sich erst nach einem gelungenen Durchgang im Tempo
      const skip = p.getByRole('button', { name: 'Schritt überspringen' })
      const end = Date.now() + 60000
      while (await skip.isDisabled()) { ok(Date.now() < end, `${id} „${name}“: Weg bleibt zu`); await act(p) }
      await skip.click()
    }
    ok(await p.getByRole('button', { name: /Sitzt/ }).count(), `${id}: kein Abschluss`)
  }
  ok(steps > least, `nur ${steps} Schritte`)
  return p
}
for (let part = 0; part < PARTS; part++) contentTests[`Themen vollständig (${part + 1}/${PARTS})`] = () => walk(at(3), TOPICS.filter((_, i) => i % PARTS === part), 40)
contentTests['Themen vollständig (Trompete)'] = () => walk(horned(), HORN_TOPICS, 40)
// Jeden Test auf jeder Stufe bis zum Ergebnis bringen, dazu eine Stufe jenseits der fünften
const EXAMS = SKILL_IDS.flatMap((id, k) => Array.from({ length: TOP + (k % 4 === 0 ? 1 : 0) }, (_, level) => [id, level]))
const HORN_EXAMS = HORN_IDS.flatMap((id) => Array.from({ length: lastLevel(id, 'trumpet') }, (_, level) => [id, level]))
const sit = async (exams, on) => {
  for (const [id, level] of exams) {
    const where = `${skillDef(id).name} ${level + 1}`
    const p = await open(ready(id, level, on), { name: 'test', id }, { speed: 40 })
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
for (let part = 0; part < PARTS; part++) contentTests[`Tests aller Stufen (${part + 1}/${PARTS})`] = () => sit(EXAMS.filter((_, i) => i % PARTS === part))
contentTests['Tests aller Stufen (Trompete)'] = () => sit(HORN_EXAMS, 'trumpet')
