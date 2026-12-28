import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const file = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url))
/** Größe einer PNG-Datei und ob sie durchsichtige Stellen haben kann, aus ihren ersten Bytes */
const png = (f: string) => {
  const b = file(`public/${f}`)
  expect(b.toString('latin1', 1, 4)).toBe('PNG')
  return { size: `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`, clear: b[25] > 3 }
}
const link = (rel: string) => new RegExp(`<link rel="${rel}" href="./([^"]+)"`).exec(file('index.html').toString())![1]

// Fehlt die Datei, nimmt iOS stumm ein Bild der Seite als Symbol. Durchsichtige Stellen füllt es schwarz.
it('nennt für den Startbildschirm des iPads ein volles Bild in der richtigen Größe', () => {
  expect(png(link('apple-touch-icon'))).toEqual({ size: '180x180', clear: false })
})
it('nennt im Manifest und für den Browser-Tab nur Symbole, die es gibt', () => {
  const { icons } = JSON.parse(file(`public/${link('manifest')}`).toString()) as { icons: { src: string; sizes: string; purpose?: string }[] }
  expect(icons.length).toBe(3)
  // Fürs Ausschneiden auf Android (maskable) muss die Fläche bis in die Ecken gehen
  for (const i of icons) expect(png(i.src)).toEqual({ size: i.sizes, clear: i.purpose !== 'maskable' })
  expect(file(`public/${link('icon')}`).toString()).toMatch(/^<svg /)
})
