import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { VERSIONS } from '../src/versions.ts'

const json = (f: string) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')) as { version: string }
const num = (nr: string) => nr.split('.').reduce((a, x) => a * 1000 + +x, 0)

it('zeigt dieselbe Versionsnummer wie das Paket', () => {
  expect(json('package.json').version).toBe(VERSIONS[0].nr)
  expect(json('package-lock.json').version).toBe(VERSIONS[0].nr)
})
it('führt die Versionen lückenlos sortiert mit Datum und Änderungen', () => {
  VERSIONS.forEach((v, i) => {
    expect(v.nr).toMatch(/^\d+\.\d+\.\d+$/)
    expect(new Date(v.date).toISOString().slice(0, 10)).toBe(v.date)
    expect(v.notes.length).toBeGreaterThan(0)
    if (i) { expect(num(v.nr)).toBeLessThan(num(VERSIONS[i - 1].nr)); expect(v.date <= VERSIONS[i - 1].date).toBe(true) }
  })
})
