/* Browsertests mit nachgebildetem Mikrofon: Klavieraufnahmen laufen in die Erkennung ein. */
import { ok, base, listening, at, ready, open, close, visit, state, click, title, noOverflow } from './helpers.mjs'

/** Das gezeigte Stück im Takt der App vorspielen: Der Vorzähler beginnt mit dem Knopf */
async function inTime(p, spare) {
  const len = await p.evaluate(async () => {
    const seq = window.__score(); const d = window.__score.def; const spt = 60 / d.tempo / 960
    const lead = 0.25 + (d.time[0] * 4 / d.time[1]) * 960 * spt
    // Klänge vorab laden, dann gleichzeitig mit dem Vorzähler starten
    await window.piano([...new Set(seq.map((n) => n.midi))].map((m) => ({ m, t: 0, d: 0.01, v: 0 })))
    ;[...document.querySelectorAll('.btn.go')][0].click()
    const ev = seq.map((n) => ({ m: n.midi, t: lead + n.start * spt + (Math.random() - 0.5) * 0.04, d: n.dur * spt * 0.9 }))
    await window.piano(ev); return ev[ev.length - 1].t
  })
  await p.locator('.result').waitFor({ timeout: (len + spare) * 1000 })
}

/** Stellt Safari nach: Klangkanäle von vor dem Hintergrund bleiben stumm oder ihre Uhr steht, obwohl sie als laufend gelten */
function flaky() {
  const dead = new WeakSet(), frozen = new WeakMap(), all = new Set()
  const proto = BaseAudioContext.prototype
  const clock = Object.getOwnPropertyDescriptor(proto, 'currentTime').get
  Object.defineProperty(proto, 'currentTime', { get() { if (!window.micAudio.has(this)) all.add(this); return frozen.get(this) ?? clock.call(this) } })
  const make = AudioContext.prototype.createMediaStreamSource
  AudioContext.prototype.createMediaStreamSource = function (s) { all.add(this); return window.deaf || dead.has(this) ? this.createGain() : make.call(this, s) }
  let seen = 'visible'
  Object.defineProperty(document, 'visibilityState', { get: () => seen })
  const turn = (v) => { seen = v; document.dispatchEvent(new Event('visibilitychange')) }
  window.leave = () => { all.forEach((c) => dead.add(c)); turn('hidden') }
  window.back = () => turn('visible')
  window.freeze = () => all.forEach((c) => frozen.set(c, clock.call(c)))
}
export const micTests = {
  async 'Mikrofon: Einrichtung misst Raum, Stimmung und Probe'() {
    const p = await open(null, null, { mic: true })
    await click(p, 'Einrichten'); await click(p, 'Weiter'); await click(p, 'Mikrofon erlauben')
    await p.getByText('Spiel das eingestrichene A').waitFor({ timeout: 9000 })
    await p.evaluate(() => window.piano([{ m: 69, t: 0.2, d: 3 }]))
    await p.getByText('Kurze Probe').waitFor({ timeout: 9000 })
    await p.waitForTimeout(1200)
    await p.evaluate(() => window.piano([60, 62, 64, 65, 67].map((m, i) => ({ m, t: 0.2 + i * 0.6, d: 0.55 }))))
    await p.getByText('Ich höre dich gut').waitFor({ timeout: 9000 })
    const s = await state(p)
    ok(Math.abs(s.settings.a4 - 440) <= 2, `Stimmung ${s.settings.a4}`)
    ok(s.settings.gate < -45, `Schwelle ${s.settings.gate}`)
    return p
  },
  async 'Mikrofon: andere Hand spielt nur ohne Mikrofon mit'() {
    const start = listening(base)
    const p = await open({ ...start, settings: { ...start.settings, headphones: true } }, { name: 'piece', id: 'haenschen-2' }, { mic: true })
    await p.waitForSelector('.mic-chip.on')
    await p.evaluate(() => { window.played = 0; const f = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { if (!window.micAudio.has(this.context)) window.played++; return f.apply(this, a) } })
    const other = async (want) => { await click(p, 'Ansicht und Hilfen'); const s = p.getByRole('switch', { name: /Andere Hand mitspielen/ }); ok((await s.isChecked()) !== want, `Schalter steht schon auf ${want}`); await s.click(); ok((await s.isChecked()) === want, 'Schalter bleibt stehen'); await p.keyboard.press('Escape') }
    const count = async () => { await p.evaluate(() => { window.played = 0 }); await click(p, 'Von vorn'); await p.waitForTimeout(600); return p.evaluate(() => window.played) }
    await click(p, 'Nur die rechte Hand üben'); await p.waitForTimeout(300)
    ok((await count()) === 0 && await p.locator('.mic-chip.on').count(), 'Die andere Hand spielt neben dem Mikrofon')
    await other(true); await p.locator('.mic-chip:not(.on)').waitFor(); ok((await count()) > 0, 'Die andere Hand schweigt ohne Mikrofon')
    ok((await state(p)).settings.useMic, 'Das Mikrofon ist ganz abgeschaltet')
    // Beide Hände: niemand begleitet, also hört das Mikrofon wieder zu
    await click(p, 'Beide Hände üben'); await p.waitForSelector('.mic-chip.on'); ok((await count()) === 0, 'Mit beiden Händen spielt die App mit')
    await click(p, 'Nur die linke Hand üben'); await p.locator('.mic-chip:not(.on)').waitFor()
    await other(false); await p.waitForSelector('.mic-chip.on'); ok((await count()) === 0, 'Die andere Hand spielt weiter')
    return p
  },
  async 'Mikrofon: Üben mit beiden Händen'() {
    const p = await open(listening(base), { name: 'piece', id: 'haenschen-2' }, { mic: true })
    await p.waitForSelector('.mic-chip.on'); await p.waitForSelector('.now')
    const ev = await p.evaluate(async () => {
      const seq = window.__score(); const spq = 0.62
      const e = seq.map((n) => ({ m: n.midi, t: 0.5 + (n.start / 960) * spq, d: Math.min(1.6, (n.dur / 960) * spq * 0.95), v: n.hand === 'R' ? 0.55 : 0.4 }))
      await window.piano(e); return e[e.length - 1].t
    })
    await p.locator('.result').waitFor({ timeout: (ev + 5) * 1000 })
    const t = await p.locator('.result').innerText()
    const st = await p.locator('.result .stars .on').count()
    ok(st >= 2, `nur ${st} Sterne: ${t}`)
    return p
  },
  async 'Mikrofon: falsche Töne schalten nicht weiter'() {
    const p = await open(listening(base), { name: 'piece', id: 'entchen' }, { mic: true })
    await p.waitForSelector('.mic-chip.on'); await p.waitForSelector('.now')
    const first = await p.locator('.now').innerText()
    await p.evaluate(() => window.piano([{ m: 66, t: 0.3, d: 0.5 }, { m: 70, t: 1, d: 0.5 }]))
    await p.locator('.key.bad').first().waitFor({ timeout: 4000 })
    await p.waitForTimeout(1500)
    ok((await p.locator('.now').innerText()) === first, 'ist weitergesprungen')
    return p
  },
  async 'Mikrofon: ein gehaltener Ton zählt nur einmal'() {
    // Die Ode beginnt mit zweimal E
    const p = await open(listening(base), { name: 'piece', id: 'ode-rh' }, { mic: true })
    await p.waitForSelector('.mic-chip.on'); await p.waitForSelector('.now')
    const hits = () => p.locator('.m-hit').count()
    await p.evaluate(() => window.piano([{ m: 64, t: 0.3, d: 3 }]))
    await p.waitForTimeout(3600)
    ok((await hits()) === 1, `ein Anschlag, ${await hits()} Noten gezählt`)
    await p.evaluate(() => window.piano([{ m: 64, t: 0.2, d: 0.5 }]))
    await p.waitForTimeout(1200)
    ok((await hits()) === 2, `zweiter Anschlag, ${await hits()} Noten gezählt`)
    return p
  },
  async 'Mikrofon: mit AirPods hört das eingebaute zu'() {
    const own = await open({ ...listening(base), settings: { ...listening(base).settings, micFrom: 'system' } }, { name: 'piece', id: 'ode-rh' }, { mic: true, headset: true })
    await own.locator('.toast', { hasText: 'AirPods hören zu' }).waitFor({ timeout: 5000 }); await close(own)
    const p = await open(listening(base), { name: 'piece', id: 'ode-rh' }, { mic: true, headset: true })
    const chip = (t) => p.locator('.mic-chip', { hasText: t }).waitFor({ timeout: 5000 })
    const hits = async () => { await p.evaluate(() => window.piano([{ m: 64, t: 0.3, d: 0.5 }])); await p.waitForTimeout(1600); return p.locator('.m-hit').count() }
    await chip('iPad hört zu'); await p.waitForSelector('.now')
    ok((await hits()) === 1, 'eingebautes Mikrofon: Ton nicht erkannt')
    ok(!(await p.locator('.mic-chip.warn, .toast').count()), 'Warnung ohne Grund')
    // Auf Wunsch die AirPods: Warnung, kein Klavier, und der Weg zurück
    await visit(p, { name: 'settings' }); await p.getByRole('button', { name: 'Wahl des Geräts' }).click()
    await p.getByText('AirPods Pro von Kim').waitFor()
    ok(!(await p.locator('.toast').count()), 'Meldung doppelt zur Erklärung')
    await noOverflow(p, 'Einstellungen mit AirPods')
    await visit(p, { name: 'piece', id: 'ode-rh' }); await p.waitForSelector('.mic-chip.warn'); await chip('AirPods hören zu'); await p.waitForSelector('.now')
    ok((await hits()) === 0, 'die nachgestellten AirPods lassen das Klavier durch')
    await p.locator('.mic-chip').click(); await click(p, 'Eingebautes Mikrofon nehmen'); await p.getByText('iPad-Mikrofon').waitFor(); await p.keyboard.press('Escape')
    await chip('iPad hört zu')
    ok((await hits()) === 1, 'nach dem Umschalten: Ton nicht erkannt')
    // Absetzen und wieder aufsetzen mitten in der Übung
    await p.evaluate(() => window.plug(false)); await p.waitForTimeout(1200)
    const n = await p.evaluate(() => window.used.length)
    await p.evaluate(() => window.plug(true)); await p.waitForFunction((n) => window.used.length > n, n, { timeout: 4000 }); await chip('iPad hört zu')
    ok((await p.evaluate(() => window.used.at(-1))) === 'ipad', 'nach dem Aufsetzen hört das falsche Mikrofon zu')
    ok((await hits()) === 2, 'nach dem Aufsetzen: Ton nicht erkannt')
    ok((await state(p)).settings.micFrom === 'builtin', 'Einstellung falsch')
    return p
  },
  async 'Mikrofon: Wiederholungen auch in Headset-Qualität'() {
    const p = await open(listening(base), { name: 'piece', id: 'ode-rh' }, { mic: true, rate: 16000 })
    await p.waitForSelector('.mic-chip.on'); await p.waitForSelector('.now')
    // Die Ode beginnt mit E E F G G F
    await p.evaluate(() => window.piano([64, 64, 65, 67, 67, 65].map((m, i) => ({ m, t: 0.4 + i * 0.45, d: 0.4 }))))
    await p.waitForTimeout(3800)
    const [hit, miss] = [await p.locator('.m-hit').count(), await p.locator('.m-miss').count()]
    ok(hit === 6 && miss === 0, `6 Töne gespielt, ${hit} gezählt, ${miss} falsch`)
    return p
  },
  async 'Mikrofon: kommt nach Verlust und nach einem Nein zurück'() {
    const p = await open(listening(base), { name: 'piece', id: 'ode-rh' }, { mic: true })
    await p.waitForSelector('.mic-chip.on')
    const hears = async (where) => { await p.waitForTimeout(500); await p.evaluate(() => window.piano([{ m: 64, t: 0.3, d: 0.5 }])); await p.locator('.m-hit').first().waitFor({ timeout: 4000 }).catch(() => { throw new Error(`${where}: hört nichts`) }) }
    // Das System nimmt der App das Mikrofon weg, etwa nach langem Abspielen
    // Gleich nach dem Start holt es der nächste Fingertipp zurück, später kommt es von selbst wieder
    await p.evaluate(() => window.loseMic()); await p.locator('.mic-chip:not(.on)').waitFor()
    await p.locator('.step-title').click(); await p.waitForSelector('.mic-chip.on'); ok(await p.evaluate(() => window.asked) === 2, 'Tipp fragt nicht neu an'); await hears('nach dem Fingertipp')
    await p.waitForTimeout(8000)
    await p.evaluate(() => window.loseMic()); await p.waitForFunction(() => window.asked === 3, null, { timeout: 4000 }); await p.waitForSelector('.mic-chip.on')
    // Einmal abgelehnt: aus der Übung heraus erneut fragen
    await p.evaluate(() => { window.refuse = true; window.loseMic() }); await p.locator('.mic-chip:not(.on)').waitFor()
    await p.locator('.mic-chip').click(); await p.getByRole('button', { name: 'Zugriff erneut anfragen' }).waitFor(); await p.evaluate(() => { window.refuse = false })
    await click(p, 'Zugriff erneut anfragen'); await p.waitForSelector('.mic-chip.on')
    return p
  },
  async 'Mikrofon: hört nach dem Hintergrund wieder zu'() {
    const p = await open(listening(base), { name: 'piece', id: 'ode-rh' }, { mic: true })
    await p.evaluate(flaky); await p.waitForSelector('.mic-chip.on')
    const hears = async (where) => { await p.waitForTimeout(500); await p.evaluate(() => window.piano([{ m: 64, t: 0.3, d: 0.5 }])); await p.locator('.m-hit').first().waitFor({ timeout: 4000 }).catch(() => { throw new Error(`${where}: hört nichts`) }) }
    // Zurück aus dem Hintergrund: Der alte Klangkanal nimmt nichts mehr auf
    await p.evaluate(() => window.leave()); await p.locator('.mic-chip:not(.on)').waitFor()
    await p.evaluate(() => window.back()); await p.waitForSelector('.mic-chip.on'); await hears('nach der Rückkehr')
    // Stehende Uhr mitten im Betrieb: Die App merkt es und holt sich einen neuen
    const n = await p.evaluate(() => { window.freeze(); return window.asked })
    await p.waitForFunction((n) => window.asked > n, n, { timeout: 8000 }); await p.waitForSelector('.mic-chip.on'); await hears('nach stehender Uhr')
    return p
  },
  async 'Mikrofon: stumm trotz Freigabe wird gemeldet'() {
    const p = await open(listening(base), { name: 'mic' }, { mic: true })
    await p.evaluate(flaky); await p.evaluate(() => { window.deaf = true })
    await click(p, 'Mikrofon erlauben')
    await p.getByRole('heading', { name: 'Kein Zugriff auf das Mikrofon' }).waitFor({ timeout: 12000 })
    ok(await p.evaluate(() => window.asked) === 2, 'nicht genau einmal selbst neu versucht')
    await p.evaluate(() => { window.deaf = false })
    await click(p, 'Noch einmal versuchen'); await title(p, 'Spiel das eingestrichene A')
    return p
  },
  async 'Mikrofon: im Tempo gespielt und bewertet'() {
    const p = await open(listening(at(1)), { name: 'piece', id: 'ode-rh' }, { mic: true })
    await p.waitForSelector('.mic-chip.on')
    await click(p, 'Im Tempo spielen')
    await inTime(p, 6)
    const t = (await p.locator('.result').innerText()).replace(/\n/g, ' ')
    const s = await state(p)
    ok(s.pieces['ode-rh']?.stars === 3 && s.pieces['ode-rh'].tempo === 100, t)
    ok(s.skills.repertoire.points > at(1).skills.repertoire.points, 'Kreis nicht gefüllt')
    return p
  },
  async 'Mikrofon: Test mit Vorspielen bestanden'() {
    const p = await open(listening(ready('technik', 0)), { name: 'test', id: 'technik' }, { mic: true })
    await click(p, 'Test beginnen')
    for (let i = 0; i < 2; i++) {
      await p.waitForSelector('.exam .mic-chip.on'); await p.waitForSelector('.sheet svg')
      await inTime(p, 6)
      const t = await p.locator('.result h3').innerText()
      ok(+t.split(' ')[0] >= 80, `Aufgabe ${i + 1}: ${t}`)
      await p.locator('.result .btn.primary').click()
    }
    await title(p, 'Stufe 1 geschafft')
    ok((await state(p)).skills.technik.level === 1, 'nicht aufgestiegen')
    return p
  },
  async 'Mikrofon: leise und laut werden unterschieden'() {
    const p = await open(listening(ready('ausdruck', 0)), { name: 'test', id: 'ausdruck' }, { mic: true })
    await click(p, 'Test beginnen')
    /** Fünf Töne je Lautstärke spielen und die Punkte der Runde lesen */
    const round = async (vol) => {
      await p.waitForSelector('.mic-chip.on'); await p.waitForTimeout(700)
      await p.evaluate((vol) => window.piano(vol.map((v, i) => ({ m: [60, 62, 64, 65, 67][i % 5], t: 0.2 + i * 0.6, d: 0.4, v }))), vol)
      await p.locator('.feedback', { hasText: 'von 100' }).waitFor({ timeout: 12000 })
      const t = await p.locator('.feedback').innerText()
      await p.getByRole('button', { name: /Nächste Runde|Weiter/ }).first().click()
      return +t.split(' ')[0]
    }
    const five = (v) => Array(5).fill(v)
    await title(p, 'Laut gegen leise')
    const far = await round([...five(0.1), ...five(0.8)])
    const same = await round([...five(0.4), ...five(0.4)])
    ok(far >= 80 && same <= 40, `deutlich ${far}, gleich ${same}`)
    return p
  },
  async 'Mikrofon: Akkorde im Test'() {
    const p = await open(listening(ready('akkorde', 0)), { name: 'test', id: 'akkorde' }, { mic: true })
    await click(p, 'Test beginnen'); await click(p, 'Los')
    await p.waitForSelector('.mic-chip.on'); await p.waitForTimeout(600)
    const total = +(await p.locator('.drill-top .num').innerText()).split('/')[1]
    for (let i = 0; i < total; i++) {
      await p.locator('.drill-top .num', { hasText: `${i + 1}/${total}` }).waitFor({ timeout: 14000 })
      const name = await p.locator('.chord-stage b').innerText()
      const root = { C: 48, D: 50, E: 52, F: 53, G: 55, A: 57, H: 59 }[name[0]]
      ok(root, `unbekannter Akkord ${name}`)
      await p.evaluate(([r, minor]) => window.piano([0, minor ? 3 : 4, 7].map((x) => ({ m: r + 12 + x, t: 0.25, d: 0.9, v: 0.5 }))), [root, /m$/.test(name)])
    }
    await p.locator('.finished h2').waitFor({ timeout: 14000 })
    const t = await p.locator('.finished h2').innerText()
    ok(+t.split(' ')[0] >= total * 0.8, t)
    return p
  },

}
