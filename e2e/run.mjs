/* Durchgehende Tests im echten Browser gegen die gebaute App (vorher: npm run build).
   Aufruf: node e2e/run.mjs [Teile der Testnamen], zum Beispiel: node e2e/run.mjs Themen "Tests aller"
   Mit --kurz erscheinen nur fehlgeschlagene Tests und die Summe.
   Braucht Node ab 22.18, weil Spielstände mit dem Code der App selbst gebaut werden. */
import { appTests } from './app.mjs'
import { contentTests } from './content.mjs'
import { browser, server } from './helpers.mjs'
import { micTests } from './mic.mjs'
import { trumpetTests } from './trumpet.mjs'

const tests = { ...micTests, ...trumpetTests, ...appTests, ...contentTests }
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
