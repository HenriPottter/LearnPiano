import { barTicks, beatTicks, secondsPerTick, stepsOf, swingTick, type Hand, type NoteEvent, type Score, type Step } from '../music/score.ts'
import { HIGH, LOW } from '../audio/detector.ts'

export type PlayMode = 'listen' | 'wait' | 'tempo'
export type Strict = 'locker' | 'normal' | 'genau'
export type Source = 'mic' | 'tap'
export type NoteMark = 'hit' | 'late' | 'miss' | 'now' | null

/** Uhr und Klang werden hineingereicht, damit sich alles ohne Audiogerät testen lässt */
export interface PlayerIO {
  now(): number
  play(midi: number, when: number, dur: number, vel: number): void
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
}

const LOOKAHEAD = 0.18
const inRange = (m: number) => m >= LOW && m <= HIGH
/** Abstände, die häufig nur Obertöne eines richtigen Tons sind */
const OVERTONE = new Set([12, 19, 24, 28, 31, 36])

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
  private lastHits: { midi: number; t: number }[] = []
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
  get progress(): number { return this.steps.length ? this.i / this.steps.length : 0 }

  start(o: StartOptions) {
    this.o = o
    this.running = true
    this.hits = this.inTime = this.wrong = this.skipped = 0
    this.barErr.clear()
    this.lastHits = []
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
        this.io.play(e.midi, now + (e.start - s.tick) * spt, Math.max(0.25, e.dur * spt), 0.4)
      }
    }
  }

  private advance() {
    const s = this.step!
    if (this.stepWrong) this.barErr.set(s.bar, (this.barErr.get(s.bar) ?? 0) + 1)
    const now = this.io.now()
    for (const n of s.notes) this.lastHits.push({ midi: n.midi, t: now })
    this.lastHits = this.lastHits.slice(-14)
    this.i++
    this.enter()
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

  /** Ein Ton wurde gehört oder getippt */
  note(midi: number, strength: number, time: number, src: Source = 'mic') {
    if (!this.running) return
    this.heard = true
    if (this.o.mode === 'wait') this.noteWait(midi, strength, time, src)
    else if (this.o.mode === 'tempo') this.noteTempo(midi, strength, time, src)
  }

  private noteWait(midi: number, strength: number, time: number, src: Source) {
    const s = this.step
    if (!s) return
    // Bei Einzeltönen muss der Ton deutlich sein, sonst zählt der Oberton einer falschen Taste
    const clear = s.notes.length > 1 || this.score.hands.length > 1 && this.o.hands.length > 1 ? 0.14 : 0.33
    if (this.pending.has(midi) && (src === 'tap' || strength >= clear)) {
      this.pending.delete(midi)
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
    if (src === 'mic' && this.o.strict !== 'genau' && nx && this.i > 0 && nx.notes.some((n) => n.midi === midi) && !s.notes.some((n) => n.midi === midi) && strength >= 0.3) {
      this.ahead.add(midi)
      const half = s.notes.length > this.pending.size
      if (this.ahead.size >= nx.notes.length && (half || this.o.strict === 'locker')) {
        for (const n of s.notes) if (this.pending.has(n.midi)) { this.ev.mark(n.ref, 'late'); this.skipped++ }
        const got = [...this.ahead]
        this.advance()
        for (const g of got) this.noteWait(g, 1, time, src)
      }
      return
    }
    if (this.isWrong(midi, strength, time, src, s.notes.map((n) => n.midi))) {
      this.wrong++
      this.stepWrong = true
      this.ev.wrong(midi)
    }
  }

  private isWrong(midi: number, strength: number, time: number, src: Source, near: number[]): boolean {
    if (src === 'tap') return true
    const min = this.o.strict === 'genau' ? 0.3 : this.o.strict === 'normal' ? 0.42 : 0.6
    if (strength < min) return false
    const recent = this.lastHits.filter((h) => time - h.t < 1.2).map((h) => h.midi)
    for (const m of [...near, ...recent]) if (m === midi || OVERTONE.has(Math.abs(m - midi))) return false
    // Dieselbe falsche Taste nicht mehrfach zählen
    if (time - (this.lastWrong.get(midi) ?? -9) < 0.35) return false
    this.lastWrong.set(midi, time)
    return true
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
      if (o.mode === 'listen' ? !mine : mine || !o.accompany) continue
      const t = at(e.start)
      const dur = Math.max(0.12, (at(e.start + e.dur) - t) * (e.staccato ? 0.45 : 0.97))
      const top = e.hand === 'R'
      items.push({ t, f: () => this.io.play(e.midi, t, dur, (o.mode === 'listen' ? (top ? 0.72 : 0.5) : 0.38) + (e.accent ? 0.15 : 0)) })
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
  position(): number | null {
    if (!this.running) return null
    if (this.o.mode === 'wait') return this.step?.tick ?? null
    const el = (this.io.now() - this.t0) / this.spt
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
      if (!best || Math.abs(time - e.t - med) < Math.abs(time - best.t - med)) best = e
    }
    if (best) {
      best.done = true
      best.off = time - best.t
      this.offsets.push(best.off)
      this.hits++
      this.ev.mark(best.n.ref, Math.abs(best.off - med) <= this.tight ? 'hit' : 'late')
      this.ev.right(midi, best.n.hand)
      this.lastHits.push({ midi, t: time })
      this.lastHits = this.lastHits.slice(-14)
      return
    }
    if (time < this.t0 - w) return
    const near = this.expects.filter((e) => Math.abs(e.t - time) < 0.6).map((e) => e.n.midi)
    if (this.isWrong(midi, strength, time, src, near)) {
      this.wrong++
      const bar = [...this.expects].reverse().find((e) => e.t <= time)?.n.bar
      if (bar !== undefined) this.barErr.set(bar, (this.barErr.get(bar) ?? 0) + 1)
      this.ev.wrong(midi)
    }
  }

  private get tight() { return this.o.strict === 'genau' ? 0.07 : this.o.strict === 'normal' ? 0.105 : 0.15 }

  /** Regelmäßig aufrufen (etwa alle 20 ms) */
  tick() {
    if (!this.running) return
    const now = this.io.now()
    if (this.o.mode === 'wait') { this.settle(); return }
    while (this.schedI < this.sched.length && this.sched[this.schedI].t <= now + LOOKAHEAD) this.sched[this.schedI++].f()
    if (!this.running) return
    // Welche Töne klingen gerade?
    let k = this.i
    while (k + 1 < this.steps.length && this.t0 + (swingTick(this.steps[k + 1].tick, this.score.def.swing) - this.startTick) * this.spt <= now + 0.02) k++
    if (k !== this.i) { this.i = k; this.ev.keys(this.steps[k].notes, 'sound') }
    if (this.o.mode === 'tempo') {
      const late = this.window + Math.max(0, this.median()) + 0.12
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
    if (now > this.t0 + (this.endTick - this.startTick) * this.spt + (this.o.mode === 'tempo' ? 0.45 : 0.1)) this.finish()
  }

  private finish() {
    this.running = false
    const o = this.o
    const audible = this.o.mode === 'tempo' ? this.expects.filter((e) => inRange(e.n.midi)).length : this.total
    const total = Math.max(1, audible)
    let accuracy = 100
    let timing = 100
    if (o.mode === 'tempo') {
      const off = this.expects.filter((e) => e.off !== null).map((e) => e.off!)
      const s = off.slice().sort((a, b) => a - b)
      const med = s.length ? Math.max(-0.08, Math.min(0.2, s[s.length >> 1])) : 0
      this.inTime = off.filter((x) => Math.abs(x - med) <= this.tight).length
      accuracy = Math.max(0, Math.min(100, ((this.hits - Math.min(this.wrong * 0.4, this.hits * 0.3)) / total) * 100))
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
