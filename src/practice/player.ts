import { barTicks, beatTicks, secondsPerTick, stepsOf, swingTick, type Hand, type NoteEvent, type Score, type Step } from '../music/score.ts'
import { HIGH, LOW } from '../audio/detector.ts'
import type { Grace } from './tones.ts'

export type PlayMode = 'listen' | 'wait' | 'tempo'
export type Strict = 'locker' | 'normal' | 'genau'
export type Source = 'mic' | 'tap'
export type NoteMark = 'hit' | 'late' | 'miss' | 'now' | null

/** Uhr und Klang werden hineingereicht, damit sich alles ohne Audiogerät testen lässt */
export interface PlayerIO {
  now(): number
  play(midi: number, when: number, dur: number, vel: number, hand: Hand): void
  click(when: number, strong: boolean): void
}

export interface Result {
  mode: PlayMode
  total: number
  hits: number
  inTime: number
  wrong: number
  skipped: number
  /** 0..100 */
  accuracy: number
  /** 0..100, Anteil der getroffenen Töne im Takt (nur Tempo-Modus) */
  timing: number
  stars: number
  /** ohne Erkennung gespielt: der Nutzer bewertet sich selbst */
  selfRate: boolean
  tempo: number
  /** Takte mit den meisten Fehlern (Index) */
  weakBars: number[]
}

export interface PlayerEvents {
  mark(ref: string, m: NoteMark): void
  /** Nächste zu spielende Töne im Übungsmodus oder gerade klingende beim Anhören */
  keys(notes: NoteEvent[], kind: 'next' | 'sound'): void
  wrong(midi: number): void
  right(midi: number, hand: Hand): void
  count(n: number): void
  end(r: Result): void
}

export interface StartOptions {
  mode: PlayMode
  hands: Hand[]
  from: number
  to: number
  /** Schläge pro Minute */
  bpm: number
  strict: Strict
  /** Spielt jemand hörbar mit (Mikrofon oder Bildschirmtasten)? */
  listening: boolean
  metronome: boolean
  /** Töne der nicht geübten Hand spielen */
  accompany: boolean
  countIn: boolean
  /** Trompete: Es klingt immer nur ein Ton. Obertöne gibt es dann nicht zu verzeihen, schiefe Töne schon. */
  solo?: boolean
  /** Trompete: wie viel Zeit ein Ton zum Ansprechen bekommt */
  grace?: Grace
}

const LOOKAHEAD = 0.18
const inRange = (m: number) => m >= LOW && m <= HIGH
/** Abstände, die häufig nur Obertöne eines richtigen Tons sind */
const OVERTONE = new Set([12, 19, 24, 28, 31, 36])
/** So schief (Halbtöne) darf ein Trompetenton sein und gilt noch als der verlangte */
const BENT = 0.7
/** Töne, die so dicht beieinander liegen (s), gehören zu einem Griff */
const TOGETHER = 0.11
/** So lange (s) wartet ein möglicher Fehler, ob im selben Moment ein richtiger Ton kam */
const JUDGE = 0.22
/** Neben einem richtigen Ton muss ein falscher fast so laut sein, sonst ist es nur Klang des richtigen */
const BESIDE = 0.8
/** Bis die Erkennung einen Trompetenton meldet, vergeht so viel Zeit (s) nach seinem Beginn */
const REPORT = 0.2
/** Kommt derselbe Ton zweimal, gehört ein später ab diesem Anteil des Abstands zum zweiten */
const NEXT = 0.7

interface Doubt { midi: number; strength: number; time: number; near: number[]; bar: number | undefined; step: number }
interface Expect { n: NoteEvent; t: number; off: number | null; done: boolean }

export class Player {
  readonly score: Score
  private io: PlayerIO
  private ev: PlayerEvents
  private o!: StartOptions
  running = false
  // Übungsmodus
  private steps: Step[] = []
  private i = 0
  private pending = new Set<number>()
  private ahead = new Set<number>()
  private firstHitAt = 0
  /** Vorher gehörte Töne können noch zum vorigen Schritt gehören */
  private stepFrom = 0
  private doubts: Doubt[] = []
  private lastHits: { midi: number; t: number; from: number }[] = []
  private stepWrong = false
  // Tempo-Modus
  private t0 = 0
  private startTick = 0
  private endTick = 0
  private spt = 1
  private expects: Expect[] = []
  private expI = 0
  private sched: { t: number; f: () => void }[] = []
  private schedI = 0
  private offsets: number[] = []
  private lastWrong = new Map<number, number>()
  // Auswertung
  private hits = 0
  private inTime = 0
  private wrong = 0
  private skipped = 0
  private total = 0
  private heard = false
  private barErr = new Map<number, number>()

  constructor(score: Score, io: PlayerIO, ev: PlayerEvents) {
    this.score = score
    this.io = io
    this.ev = ev
  }

  get step(): Step | undefined { return this.steps[this.i] }

  start(o: StartOptions) {
    this.o = o
    this.running = true
    this.hits = this.inTime = this.wrong = this.skipped = 0
    this.barErr.clear()
    this.lastHits = []
    this.doubts = []
    this.lastWrong.clear()
    this.stepFrom = 0
    this.heard = false
    this.steps = stepsOf(this.score, o.hands, o.from, o.to)
    this.total = this.steps.reduce((s, x) => s + x.notes.length, 0)
    if (!this.steps.length) { this.finish(); return }
    if (o.mode === 'wait') {
      this.i = 0
      this.enter()
    } else this.schedule()
  }

  stop() {
    this.running = false
    this.sched = []
  }

  // ---------- Übungsmodus: wartet auf die richtigen Töne ----------
  private enter() {
    const s = this.step
    if (!s) { this.finish(); return }
    this.pending = new Set(s.notes.map((n) => n.midi))
    this.ahead.clear()
    this.firstHitAt = 0
    this.stepWrong = false
    for (const n of s.notes) this.ev.mark(n.ref, 'now')
    this.ev.keys(s.notes, 'next')
    if (this.o.accompany && this.o.hands.length === 1) {
      const end = this.steps[this.i + 1]?.tick ?? this.score.bars[this.o.to].start + this.score.bars[this.o.to].len
      const spt = secondsPerTick(this.score.def, this.o.bpm)
      const now = this.io.now()
      for (const e of this.score.events) {
        if (this.o.hands.includes(e.hand) || e.start < s.tick - 5 || e.start >= end - 5 || e.bar < this.o.from || e.bar > this.o.to) continue
        this.io.play(e.midi, now + (e.start - s.tick) * spt, Math.max(0.25, e.dur * spt), 0.4, e.hand)
      }
    }
  }

  private advance() {
    const s = this.step!
    if (this.stepWrong) this.barErr.set(s.bar, (this.barErr.get(s.bar) ?? 0) + 1)
    const now = this.io.now()
    for (const n of s.notes) if (this.pending.has(n.midi)) this.remember(n.midi, now)
    this.i++
    // Mitklingende Töne desselben Griffs dürfen nicht schon den nächsten Schritt erfüllen
    const gap = this.step ? (this.step.tick - s.tick) * secondsPerTick(this.score.def) : 0
    const at = Math.max(0, ...this.lastHits.map((h) => h.t))
    this.stepFrom = at + Math.min(TOGETHER, gap / 2)
    this.enter()
  }

  /** `from`: ab wann ein falscher Ton noch zum Ansetzen dieses Tons gehören kann */
  private remember(midi: number, t: number, from = -Infinity) {
    this.lastHits.push({ midi, t, from })
    this.lastHits = this.lastHits.slice(-20)
  }

  /** Aktuellen Schritt ohne Prüfung weiterschalten */
  skip() {
    if (!this.running || this.o.mode !== 'wait' || !this.step) return
    for (const n of this.step.notes) if (this.pending.has(n.midi)) { this.ev.mark(n.ref, 'late'); this.skipped++ }
    this.advance()
  }

  back() {
    if (!this.running || this.o.mode !== 'wait' || this.i === 0) return
    for (const n of this.step?.notes ?? []) this.ev.mark(n.ref, null)
    this.i--
    this.enter()
  }

  private tolerance(n: number): number {
    if (this.o.strict === 'genau' || n < 3) return 0
    return this.o.strict === 'normal' ? 1 : Math.floor(n * 0.4)
  }

  /** Ein Ton wurde gehört oder getippt; `cents`: wie weit er neben `midi` lag */
  note(midi: number, strength: number, time: number, src: Source = 'mic', cents = 0) {
    if (!this.running) return
    this.heard = true
    if (this.o.solo) midi = this.meant(midi + cents / 100, time) ?? midi
    if (this.o.mode === 'wait') this.noteWait(midi, strength, time, src)
    else if (this.o.mode === 'tempo') this.noteTempo(midi, strength, time, src)
  }

  /** Der verlangte Ton, dem ein schiefer am nächsten kommt */
  private meant(pitch: number, time: number): number | undefined {
    const open = this.o.mode === 'wait' ? [...this.pending] : this.expects.filter((e) => !e.done && time - e.t < Math.max(0.5, this.reach) && e.t - time < 0.5).map((e) => e.n.midi)
    return open.filter((m) => Math.abs(m - pitch) <= BENT).sort((a, b) => Math.abs(a - pitch) - Math.abs(b - pitch))[0]
  }
  private overtone(d: number) { return !this.o.solo && OVERTONE.has(d) }

  private noteWait(midi: number, strength: number, time: number, src: Source, follow = false) {
    const s = this.step
    if (!s) return
    if (src === 'mic' && !follow && time < this.stepFrom && this.lastHits.some((h) => this.stepFrom - h.t < 0.3 && (h.midi === midi || this.overtone(midi - h.midi)))) return
    // Bei Einzeltönen muss der Ton deutlich sein, sonst zählt der Oberton einer falschen Taste
    const clear = s.notes.length > 1 || this.score.hands.length > 1 && this.o.hands.length > 1 ? 0.14 : 0.33
    if (this.pending.has(midi) && (src === 'tap' || strength >= clear)) {
      this.pending.delete(midi)
      this.remember(midi, time)
      if (!this.firstHitAt) this.firstHitAt = time
      const n = s.notes.find((x) => x.midi === midi)!
      this.ev.mark(n.ref, this.stepWrong ? 'late' : 'hit')
      this.ev.right(midi, n.hand)
      this.hits++
      this.settle()
      return
    }
    // Spielt jemand flüssig weiter, obwohl ein Ton nicht erkannt wurde, folgen wir
    const nx = this.steps[this.i + 1]
    if (src === 'mic' && this.o.strict !== 'genau' && !(this.o.solo && this.o.strict === 'normal') && nx && this.i > 0 && nx.notes.some((n) => n.midi === midi) && !s.notes.some((n) => n.midi === midi) && strength >= 0.3) {
      this.ahead.add(midi)
      const half = s.notes.length > this.pending.size
      if (this.ahead.size >= nx.notes.length && (half || this.o.strict === 'locker')) {
        for (const n of s.notes) if (this.pending.has(n.midi)) { this.ev.mark(n.ref, 'late'); this.skipped++ }
        const got = [...this.ahead]
        this.advance()
        for (const g of got) this.noteWait(g, 1, time, src, true)
      }
      return
    }
    this.suspect({ midi, strength, time, near: s.notes.map((n) => n.midi), bar: s.bar, step: this.i }, src)
  }

  /** Unerwarteter Ton: getippte zählen sofort, gehörte erst nach kurzer Bedenkzeit */
  private suspect(d: Doubt, src: Source) {
    if (src === 'tap') { this.fault(d); return }
    if (d.strength >= (this.o.strict === 'genau' ? 0.3 : this.o.strict === 'normal' ? 0.42 : 0.6)) this.doubts.push(d)
  }
  private judge(now: number) {
    if (!this.doubts.length) return
    const settle = this.o.grace?.settle ?? 0
    const wait = this.o.grace ? Math.max(JUDGE, settle + REPORT) : JUDGE
    const due = this.doubts.filter((d) => now - d.time >= wait)
    this.doubts = this.doubts.filter((d) => now - d.time < wait)
    for (const d of due) {
      const rung = this.lastHits.filter((h) => h.t - d.time < JUDGE && d.time - h.t < 2)
      if ([...d.near, ...rung.map((h) => h.midi)].some((m) => m === d.midi || this.overtone(Math.abs(m - d.midi)))) continue
      // An der Trompete sucht sich ein Ton oft erst: Steht gleich danach der richtige, war das kein Fehler
      if (this.lastHits.some((h) => h.t > d.time && h.t - d.time <= settle && d.time >= h.from)) continue
      // Kam im selben Moment ein richtiger Ton, ist ein leiserer daneben meist nur sein Klang,
      // es sei denn, ein verlangter Ton fehlt: Dann war es wohl die falsche Taste
      if (this.o.strict !== 'genau' && d.strength < BESIDE && !this.lacking(d) && rung.some((h) => Math.abs(h.t - d.time) < TOGETHER)) continue
      // Dieselbe falsche Taste nicht mehrfach zählen
      if (d.time - (this.lastWrong.get(d.midi) ?? -9) < 0.35) continue
      this.lastWrong.set(d.midi, d.time)
      this.fault(d)
    }
  }
  /** Fehlt zur Zeit dieses Tons noch einer, der verlangt war? */
  private lacking(d: Doubt): boolean {
    if (this.o.mode === 'wait') return d.step === this.i && this.pending.size > 0 && this.pending.size < this.step!.notes.length
    const at = d.time - this.median()
    return this.expects.some((e) => !e.done && Math.abs(e.t - at) < this.window)
  }
  private fault(d: Doubt) {
    this.wrong++
    if (this.o.mode === 'wait' && d.step === this.i) this.stepWrong = true
    else if (d.bar !== undefined) this.barErr.set(d.bar, (this.barErr.get(d.bar) ?? 0) + 1)
    this.ev.wrong(d.midi)
  }

  /** Schritt abschließen, wenn genug Töne da sind */
  private settle() {
    const s = this.step
    if (!s || !this.running) return
    // Töne außerhalb des hörbaren Bereichs nicht verlangen
    const open = [...this.pending].filter(inRange)
    if (!open.length && (this.pending.size < s.notes.length || s.notes.length === 0)) { this.advance(); return }
    if (this.firstHitAt && this.pending.size <= this.tolerance(s.notes.length) && this.io.now() - this.firstHitAt > 0.45) {
      for (const n of s.notes) if (this.pending.has(n.midi)) { this.ev.mark(n.ref, 'late'); this.skipped++ }
      this.advance()
    }
  }

  // ---------- Tempo-Modus und Anhören ----------
  private schedule() {
    const { def, bars } = this.score
    const o = this.o
    this.spt = secondsPerTick(def, o.bpm)
    this.startTick = bars[o.from].start
    this.endTick = bars[o.to].start + bars[o.to].len
    const bt = beatTicks(def.time)
    const full = barTicks(def.time)
    const pickup = full - bars[o.from].len
    // Vorzähler: ein Takt, bei Auftakt entsprechend weiter
    let lead = 0
    if (o.countIn) {
      lead = o.from === 0 && pickup > 1 ? pickup : full
      if (lead / bt < 2) lead += full
    }
    this.t0 = this.io.now() + 0.25 + lead * this.spt
    const at = (tick: number) => this.t0 + (swingTick(tick, def.swing) - this.startTick) * this.spt
    const items: { t: number; f: () => void }[] = []
    if (o.countIn) {
      const n = Math.round(lead / bt)
      const perBar = Math.round(full / bt)
      for (let k = 0; k < n; k++) {
        const t = this.t0 - (n - k) * bt * this.spt
        const beat = (k - n + (pickup > 1 && o.from === 0 ? Math.round(pickup / bt) : 0)) % perBar
        items.push({ t, f: () => { this.io.click(t, beat === 0 || k === 0); this.ev.count(k + 1) } })
      }
    }
    if (o.metronome) {
      for (let b = o.from; b <= o.to; b++) {
        const bar = bars[b]
        const off = b === 0 && bar.len < full - 1 ? full - bar.len : 0
        for (let x = Math.ceil(off / bt) * bt; x < off + bar.len - 1; x += bt) {
          const t = this.t0 + (bar.start + x - off - this.startTick) * this.spt
          const strong = x === 0
          items.push({ t, f: () => this.io.click(t, strong) })
        }
      }
    }
    for (const e of this.score.events) {
      if (e.bar < o.from || e.bar > o.to) continue
      const mine = o.hands.includes(e.hand)
      // Beim Anhören spielt die App die gewählten Hände, an der Trompete auf Wunsch auch das Klavier dazu
      if (o.mode === 'listen' ? !mine && !(o.solo && o.accompany) : mine || !o.accompany) continue
      const t = at(e.start)
      const dur = Math.max(0.12, (at(e.start + e.dur) - t) * (e.staccato ? 0.45 : 0.97))
      const top = e.hand === 'R'
      items.push({ t, f: () => this.io.play(e.midi, t, dur, (o.mode === 'listen' ? (top ? 0.72 : 0.5) : 0.38) + (e.accent ? 0.15 : 0), e.hand) })
    }
    this.sched = items.sort((a, b) => a.t - b.t)
    this.schedI = 0
    this.expects = o.mode === 'tempo'
      ? this.steps.flatMap((s) => s.notes).map((n) => ({ n, t: at(n.start), off: null, done: false }))
      : []
    this.expI = 0
    this.offsets = []
    this.i = -1
  }

  /** Aktuelle Notenposition in Ticks (negativ/null während des Vorzählers) */
  position(now = this.io.now()): number | null {
    if (!this.running) return null
    if (this.o.mode === 'wait') return this.step?.tick ?? null
    const el = (now - this.t0) / this.spt
    if (el < 0) return this.startTick
    const raw = this.startTick + el
    if (!this.score.def.swing) return raw
    // Umkehrung des Swing-Versatzes
    const PPQ = 960
    const beat = Math.floor(raw / PPQ) * PPQ
    const f = (raw - beat) / PPQ
    return beat + PPQ * (f < 2 / 3 ? (f * 3) / 4 : 0.5 + (f - 2 / 3) * 1.5)
  }

  private get window() { return Math.min(0.3, Math.max(0.16, beatTicks(this.score.def.time) * this.spt * 0.45)) }
  /** So weit (s) hinter seinem Platz wird ein richtiger Ton noch gefunden */
  private get reach() { return Math.max(this.window + 0.05 + Math.max(0, this.median()), (this.o.grace?.late ?? 0) + 0.1) }
  private median(): number {
    if (this.offsets.length < 3) return 0.05
    const s = this.offsets.slice(-15).sort((a, b) => a - b)
    return Math.max(-0.08, Math.min(0.2, s[s.length >> 1]))
  }

  private noteTempo(midi: number, strength: number, time: number, src: Source) {
    const w = this.window
    const med = this.median()
    let best: Expect | null = null
    for (let k = Math.max(0, this.expI - 1); k < this.expects.length; k++) {
      const e = this.expects[k]
      if (e.t + med - w - 0.1 > time) break
      if (e.done || e.n.midi !== midi || Math.abs(time - e.t - med) > w + 0.05) continue
      if (this.o.grace) continue
      if (!best || Math.abs(time - e.t - med) < Math.abs(time - best.t - med)) best = e
    }
    if (this.o.grace) best = this.inOrder(midi, time)
    if (best) {
      best.done = true
      best.off = time - best.t
      this.offsets.push(best.off)
      this.hits++
      this.ev.mark(best.n.ref, this.timely(best.off, med) ? 'hit' : 'late')
      this.ev.right(midi, best.n.hand)
      this.remember(midi, time, best.t - w)
      return
    }
    if (time < this.t0 - w) return
    const near = this.expects.filter((e) => Math.abs(e.t - time) < 0.6).map((e) => e.n.midi)
    this.suspect({ midi, strength, time, near, bar: [...this.expects].reverse().find((e) => e.t <= time)?.n.bar, step: this.i }, src)
  }

  /** Trompete: Töne kommen eher zu spät als zu früh, deshalb gehört ein Ton zum ersten offenen Platz und nicht zum nächsten */
  private inOrder(midi: number, time: number): Expect | null {
    const open = this.expects.filter((e) => !e.done && e.n.midi === midi && time - e.t <= this.reach && time - e.t >= this.median() - this.window - 0.05)
    const [a, b] = open
    return b && time - Math.max(0, this.median()) - a.t > NEXT * (b.t - a.t) ? b : a ?? null
  }
  /** Im Takt? Wer durchgehend etwas später spielt, bleibt es. An der Trompete zählt auch ein einzelner später Ton. */
  private timely(off: number, med: number): boolean {
    if (!this.o.grace) return Math.abs(off - med) <= this.tight
    return off >= Math.min(0, med) - this.tight && off <= Math.max(this.o.grace.late, med + this.tight)
  }
  private get tight() { return this.o.strict === 'genau' ? 0.07 : this.o.strict === 'normal' ? 0.105 : 0.15 }

  /** Regelmäßig aufrufen (etwa alle 20 ms) */
  tick() {
    if (!this.running) return
    const now = this.io.now()
    this.judge(now)
    if (this.o.mode === 'wait') { this.settle(); return }
    while (this.schedI < this.sched.length && this.sched[this.schedI].t <= now + LOOKAHEAD) this.sched[this.schedI++].f()
    if (!this.running) return
    // Welche Töne klingen gerade?
    let k = this.i
    while (k + 1 < this.steps.length && this.t0 + (swingTick(this.steps[k + 1].tick, this.score.def.swing) - this.startTick) * this.spt <= now + 0.02) k++
    if (k !== this.i) { this.i = k; this.ev.keys(this.steps[k].notes, 'sound') }
    if (this.o.mode === 'tempo') {
      const late = this.o.grace ? this.reach + REPORT : this.window + Math.max(0, this.median()) + 0.12
      while (this.expI < this.expects.length && this.expects[this.expI].t + late < now) {
        const e = this.expects[this.expI++]
        if (!e.done) {
          e.done = true
          if (this.o.listening && inRange(e.n.midi)) {
            this.ev.mark(e.n.ref, 'miss')
            this.barErr.set(e.n.bar, (this.barErr.get(e.n.bar) ?? 0) + 1)
          }
        }
      }
    }
    if (now > this.t0 + (this.endTick - this.startTick) * this.spt + (this.o.mode === 'tempo' ? Math.max(0.45, this.o.grace ? this.o.grace.late + REPORT : 0) : 0.1)) this.finish()
  }

  private finish() {
    this.judge(Infinity)
    this.running = false
    const o = this.o
    const audible = this.o.mode === 'tempo' ? this.expects.filter((e) => inRange(e.n.midi)).length : this.total
    const total = Math.max(1, audible)
    let accuracy = 100
    let timing = 100
    if (o.mode === 'tempo') {
      // Wer alle Töne trifft, behält zwei Sterne: Zusatztöne können auch aus dem Raum kommen
      const off = this.expects.filter((e) => e.off !== null).map((e) => e.off!)
      const s = off.slice().sort((a, b) => a - b)
      const med = s.length ? Math.max(-0.08, Math.min(0.2, s[s.length >> 1])) : 0
      this.inTime = off.filter((x) => this.timely(x, med)).length
      accuracy = Math.max(0, Math.min(100, ((this.hits - Math.min(this.wrong * 0.4, this.hits * 0.2)) / total) * 100))
      timing = off.length ? (this.inTime / off.length) * 100 : 0
    } else if (o.mode === 'wait') {
      accuracy = Math.max(0, 100 * (1 - (this.wrong * 0.7 + this.skipped * 0.5) / total))
    }
    const selfRate = o.mode !== 'listen' && (!o.listening || !this.heard || (o.mode === 'wait' && this.skipped > total * 0.5))
    const stars = selfRate ? 0 : o.mode === 'tempo'
      ? accuracy >= 90 && timing >= 70 ? 3 : accuracy >= 75 && timing >= 45 ? 2 : accuracy >= 55 ? 1 : 0
      : accuracy >= 92 ? 3 : accuracy >= 75 ? 2 : 1
    const weakBars = [...this.barErr.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([b]) => b)
    this.ev.end({
      mode: o.mode, total, hits: this.hits, inTime: this.inTime, wrong: this.wrong, skipped: this.skipped,
      accuracy: Math.round(accuracy), timing: Math.round(timing), stars, selfRate,
      tempo: Math.round((o.bpm / this.score.def.tempo) * 100), weakBars,
    })
  }
}
