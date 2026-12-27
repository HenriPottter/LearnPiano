/* Browsertests, die alle Themen und alle Tests einmal durchgehen. */
import { SKILL_IDS, skillDef, TOP, TOPICS } from '../src/content/skills.ts'
import { ok, at, ready, open, visit, state, click, noOverflow, act, until } from './helpers.mjs'

export const contentTests = {}
const PARTS = 8
// Alle Schritte aller Themen einmal öffnen, auf mehrere Seiten verteilt
for (let part = 0; part < PARTS; part++) contentTests[`Themen vollständig (${part + 1}/${PARTS})`] = async () => {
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
for (let part = 0; part < PARTS; part++) contentTests[`Tests aller Stufen (${part + 1}/${PARTS})`] = async () => {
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
