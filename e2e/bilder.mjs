/* Bilder aller Klavieransichten, um zwei Stände der App zu vergleichen (vorher: npm run build).
   Aufruf: node e2e/bilder.mjs ORDNER [VERGLEICHSORDNER]
   Ohne zweiten Ordner werden nur Bilder abgelegt, mit ihm nennt das Skript jedes Bild, das sich unterscheidet.
   Die Bilder kommen nicht ins Projekt: Den alten Stand liefert jederzeit der Commit davor. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { browser, open, server, visit } from './helpers.mjs'

const [dir, old] = process.argv.slice(2)
if (!dir) { console.error('Aufruf: node e2e/bilder.mjs ORDNER [VERGLEICHSORDNER]'); process.exit(1) }
mkdirSync(dir, { recursive: true })
const NOW = new Date('2026-11-20T15:00:00Z')
const s = JSON.parse(readFileSync(new URL('../tests/fixtures/stand-v2.json', import.meta.url), 'utf8'))
const VIEWS = [
  ...['home', 'skills', 'library', 'training', 'progress', 'settings', 'placement', 'session'].map((name) => ({ name })),
  ...['noten', 'gehoer', 'repertoire'].map((id) => ({ name: 'skill', id })), { name: 'topic', id: 'u4-1' }, { name: 'topic', id: 'u4-1', depth: 2 }, { name: 'piece', id: 'chopin-7' }, { name: 'piece', id: 'ode' },
  { name: 'test', id: 'noten' }, ...['rhythm', 'metronome', 'lexicon', 'free', 'jam'].map((id) => ({ name: 'tool', id })),
]
const SIZES = [[1180, 820], [820, 1180], [390, 844], [800, 480]]
let differ = 0
let n = 0
/** Erst wenn zwei Aufnahmen hintereinander gleich sind, ist die Ansicht zur Ruhe gekommen */
async function still(p) {
  let last
  for (let i = 0; i < 12; i++) {
    const png = await p.screenshot({ fullPage: true, animations: 'disabled' })
    if (last?.equals(png)) return png
    last = png
    await p.waitForTimeout(150)
  }
  return last
}
const lab = await browser.newPage()
/** Zahl der Punkte, die sich sichtbar unterscheiden. Rundungen um ein, zwei Farbstufen zählen nicht. */
const points = (a, b) => lab.evaluate(async (list) => {
  const [x, y] = await Promise.all(list.map(async (src) => {
    const i = new Image()
    i.src = `data:image/png;base64,${src}`
    await i.decode()
    const c = new OffscreenCanvas(i.width, i.height).getContext('2d')
    c.drawImage(i, 0, 0)
    return c.getImageData(0, 0, i.width, i.height)
  }))
  if (x.width !== y.width || x.height !== y.height) return -1
  let k = 0
  for (let i = 0; i < x.data.length; i += 4) if ([0, 1, 2].some((j) => Math.abs(x.data[i + j] - y.data[i + j]) > 2)) k++
  return k
}, [a, b].map((x) => x.toString('base64')))
for (const theme of ['light', 'dark']) await Promise.all(SIZES.map(async (size) => {
  const p = await open({ ...s, settings: { ...s.settings, theme, useMic: false } }, { name: 'home' }, { size, ctx: { reducedMotion: 'reduce' } })
  // Feste Uhr und fester Zufall, damit Datum und Aufgaben in jedem Lauf gleich sind
  await p.clock.setFixedTime(NOW)
  await p.addInitScript(() => { window.dice = 7; Math.random = () => (window.dice = (window.dice * 16807) % 2147483647) / 2147483647 })
  await p.reload()
  await p.waitForSelector('main')
  await p.evaluate(() => document.fonts.ready)
  // Jede Ansicht beginnt mit demselben Zufall, auch beim Wiederholen
  const show = async (v) => { await p.evaluate(() => { window.dice = 7 }); await visit(p, v) }
  for (const v of VIEWS) {
    await show(v)
    await p.waitForTimeout(500)
    const name = [size.join('x'), theme, v.name, v.id, v.depth].filter(Boolean).join('-') + '.png'
    const file = join(old ?? dir, name)
    const before = old && existsSync(file) ? readFileSync(file) : null
    let png = await still(p)
    let k = before && !before.equals(png) ? await points(before, png) : 0
    // Kantenglättung schwankt manchmal, eine echte Änderung bleibt: vor dem Melden noch zweimal aufnehmen
    for (let i = 0; i < 2 && k; i++) {
      await visit(p, { name: v.name === 'library' ? 'skills' : 'library' })
      await p.waitForTimeout(200)
      await show(v)
      await p.waitForTimeout(500)
      png = await still(p)
      k = await points(before, png)
    }
    writeFileSync(join(dir, name), png)
    n++
    if (old && (!before || k)) { differ++; console.log(`anders ${name}: ${!before ? 'fehlt im Vergleich' : k < 0 ? 'andere Größe' : `${k} Punkte`}`) }
  }
  if (p.errs.length) console.log(`Fehler in der Konsole (${size.join('x')} ${theme}): ${p.errs[0]}`)
  await p.context().close()
}))
console.log(old ? `${differ} von ${n} Bildern anders` : `${n} Bilder in ${dir}`)
await browser.close()
await server.close()
process.exit(0)
