import type { Hands, MelodyNote } from "@/lib/music/melody"
import { melodyTutor, sustainedFingers, thumbPass, type TutorNote } from "@/lib/music/tutor"
import { mod12 } from "@/lib/music/notes"
import { observe, type Observation } from "@/lib/teacher/assessment"

/**
 * The falling-notes game: a clock that runs the song, plays what the learner
 * doesn't, and judges what they play. No React, no DOM: the page drives it
 * with tick() every frame and press() for every key.
 *
 *  - listen: the app plays everything; the notes fall and the keys light up.
 *  - wait:   the notes fall and stop on the keys until you play them.
 *  - rhythm: the song keeps going; each note is judged by how close to the line you hit it.
 */
export type GameMode = "listen" | "wait" | "rhythm"
export type Judgment = "perfect" | "good" | "miss"
export type GameStatus = "idle" | "playing" | "paused" | "done"
/** The letter on the results screen, rhythm-game style: SS is flawless, D is "keep going". */
export type Grade = "SS" | "S" | "A" | "B" | "C" | "D"

/** How far from the line a key still counts, in real milliseconds (whatever the speed). */
export const PERFECT_MS = 75
export const GOOD_MS = 160
export const POINTS: Record<"perfect" | "good", number> = { perfect: 100, good: 50 }
/** ×1, then one more every 10 notes in a row, up to ×4 */
export const multiplierFor = (combo: number) => Math.min(4, 1 + Math.floor(combo / 10))

/** seconds of audio scheduled ahead of the clock */
const LOOKAHEAD = 0.2
const EPS = 1e-6
const GRID = 48

export interface GameNote extends MelodyNote {
  id: number
  /** played by the learner (the rest is played by the app, or just shown) */
  mine: boolean
  /** wait mode: which group of simultaneous notes it belongs to (-1 = not mine) */
  step: number
  /** "skip" = jumped over by a seek */
  result: Judgment | "skip" | null
  /** rhythm mode: ms early (negative) or late (positive) */
  delta: number
}

export interface GameAudio {
  /** audio clock, seconds */
  now(): number
  /** how long until something scheduled now is heard, seconds */
  latency(): number
  schedule(notes: { at: number; dur: number; midi: number; velocity?: number }[], start: number): unknown
  click(at: number, accent: boolean): void
  stopScheduled(): void
}

/** A flash on a key, for the highway to draw. t = performance.now() */
export interface Fx {
  midi: number
  kind: Judgment | "wrong" | "hit"
  t: number
}

export type LitTone = "next" | "target" | "done" | "scale"
export interface Lit {
  noteId: number
  /** as played (octave offset applied) */
  midi: number
  tone: LitTone
  finger?: number
  mine: boolean
}

export interface GameResult {
  mode: GameMode
  /** started from the beginning (a full run counts for records) */
  full: boolean
  score: number
  maxCombo: number
  perfect: number
  good: number
  miss: number
  wrong: number
  /** wait mode */
  errors: number
  /** 0..1 */
  accuracy: number
  grade: Grade
  total: number
}

export interface GameSnapshot {
  status: GameStatus
  /** wait mode: stopped on a note, waiting for you */
  waiting: boolean
  score: number
  combo: number
  maxCombo: number
  multiplier: number
  perfect: number
  good: number
  miss: number
  wrong: number
  /** wait mode */
  stepIndex: number
  errors: number
  /** wait mode: the last wrong key (as played) */
  wrongMidi: number | null
  /** octave shift picked by the first note played */
  offset: number | null
  /** 1-based, 0 during the lead-in */
  bar: number
  lit: Lit[]
  /** rhythm mode: accuracy of the notes judged so far, 0..1 */
  accuracy: number
  /** the latest judgment, for the big word in the middle (seq changes on every one) */
  last: { kind: Fx["kind"]; seq: number } | null
  /** beats left before the first note (4, 3, 2, 1), null otherwise */
  countIn: number | null
  result: GameResult | null
}

export interface GameOptions {
  notes: MelodyNote[]
  hands: Hands
  mode: GameMode
  bpm: number
  meter: number
  /** 1 = as written */
  speed?: number
  metronome?: boolean
  audio: GameAudio
}

/** A "Bom" is worth a bit more than half a "Perfeito". */
const GOOD_WEIGHT = 0.6

export function gradeFor(r: Pick<GameResult, "mode" | "accuracy" | "perfect" | "good" | "miss" | "wrong" | "errors" | "total">): Grade {
  const flawless = r.mode === "rhythm" ? r.perfect === r.total && r.wrong === 0 : r.errors === 0
  if (flawless) return "SS"
  if (r.accuracy >= 0.95 && (r.mode !== "rhythm" || r.miss === 0)) return "S"
  return r.accuracy >= 0.9 ? "A" : r.accuracy >= 0.8 ? "B" : r.accuracy >= 0.7 ? "C" : "D"
}

/** Beats of music between the top of the highway and the line: about three seconds at the written tempo. */
export function windowBeatsFor(bpm: number) {
  return Math.max(4, Math.min(12, Math.round((bpm / 60) * 3)))
}

export class SongGame {
  readonly mode: GameMode
  readonly bpm: number
  readonly meter: number
  /** every note, sorted by onset */
  readonly notes: GameNote[]
  /** the learner's notes, sorted by onset */
  readonly mine: GameNote[]
  /** wait mode: the learner's notes grouped by onset */
  readonly steps: GameNote[][]
  /** Timing and corrections by onset, for the teacher after a full run. */
  readonly observations: Observation[] = []
  /** what the app plays */
  private readonly auto: GameNote[]
  readonly first: number
  readonly end: number
  readonly windowBeats: number
  readonly startPos: number
  /** longest note, to find what's on screen quickly */
  readonly maxDur: number

  speed: number
  metronome: boolean
  pos: number
  fx: Fx[] = []

  private audio: GameAudio
  private status: GameStatus = "idle"
  private anchor = { perf: 0, pos: 0, audio: 0 }
  private autoIdx = 0
  private clickBeat = 0
  private missIdx = 0
  private full = true
  private stepIndex = 0
  private got = new Set<number>()
  private offset: number | null = null
  private score = 0
  private combo = 0
  private maxCombo = 0
  private counts = { perfect: 0, good: 0, miss: 0, wrong: 0 }
  private errors = 0
  private wrongMidi: number | null = null
  private result: GameResult | null = null
  private last: GameSnapshot["last"] = null
  private litKey = ""
  private lit: Lit[] = []
  private bar = 0
  private snap: GameSnapshot
  private listeners = new Set<() => void>()
  private finishListeners = new Set<(r: GameResult) => void>()

  constructor({ notes, hands, mode, bpm, meter, speed = 1, metronome = false, audio }: GameOptions) {
    this.mode = mode
    this.bpm = bpm
    this.meter = meter
    this.speed = speed
    this.metronome = metronome
    this.audio = audio

    // the same key twice at the same moment (two hands, or a doubled MIDI track) is one note
    const seen = new Set<string>()
    const sorted = [...notes].sort((a, b) => a.at - b.at || a.midi - b.midi)
    this.notes = []
    for (const n of sorted) {
      const k = `${Math.round(n.at * GRID)}:${n.midi}`
      if (seen.has(k)) continue
      seen.add(k)
      const mine = hands === "both" || n.hand === hands
      this.notes.push({ ...n, id: this.notes.length, mine, step: -1, result: null, delta: 0 })
    }
    this.mine = this.notes.filter((n) => n.mine)
    this.auto = mode === "listen" ? this.notes : this.notes.filter((n) => !n.mine)

    const byOnset = new Map<number, GameNote[]>()
    for (const n of this.mine) {
      const k = Math.round(n.at * GRID)
      const list = byOnset.get(k) ?? []
      list.push(n)
      byOnset.set(k, list)
    }
    this.steps = [...byOnset.values()]
    this.steps.forEach((s, i) => s.forEach((n) => (n.step = i)))

    this.first = this.notes.length ? this.notes[0].at : 0
    this.end = this.notes.reduce((e, n) => Math.max(e, n.at + n.dur), 0)
    this.maxDur = this.notes.reduce((m, n) => Math.max(m, n.dur), 0)
    this.windowBeats = windowBeatsFor(bpm)
    this.startPos = this.first - this.windowBeats
    this.pos = this.startPos
    this.snap = this.build()
  }

  // ---------------------------------------------------------------- React side

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  getSnapshot = () => this.snap
  onFinish(fn: (r: GameResult) => void) {
    this.finishListeners.add(fn)
    return () => {
      this.finishListeners.delete(fn)
    }
  }

  get bps() {
    return (this.bpm * this.speed) / 60
  }
  get playing() {
    return this.status === "playing"
  }
  get currentStatus() {
    return this.status
  }
  /** the octave shift to draw with */
  get shift() {
    return this.offset ?? 0
  }

  private build(): GameSnapshot {
    return {
      status: this.status,
      waiting: this.mode === "wait" && this.status === "playing" && this.pos >= this.freezeAt() - EPS,
      score: this.score,
      combo: this.combo,
      maxCombo: this.maxCombo,
      multiplier: multiplierFor(this.combo),
      ...this.counts,
      stepIndex: this.stepIndex,
      errors: this.errors,
      wrongMidi: this.wrongMidi,
      offset: this.offset,
      bar: this.bar,
      lit: this.lit,
      accuracy: this.liveAccuracy(),
      last: this.last,
      countIn: this.countIn(),
      result: this.result,
    }
  }

  private emit() {
    const next = this.build()
    const prev = this.snap
    let same = true
    for (const k in next) {
      if (next[k as keyof GameSnapshot] !== prev[k as keyof GameSnapshot]) {
        same = false
        break
      }
    }
    if (same) return
    this.snap = next
    this.listeners.forEach((l) => l())
  }

  // ---------------------------------------------------------------- transport

  play(now = performance.now()) {
    if (this.status === "playing") return
    if (this.status === "done") this.restart()
    this.status = "playing"
    this.reanchor(now)
    this.rewindAudio()
    this.updateLit()
    this.emit()
  }

  pause() {
    if (this.status !== "playing") return
    const last = this.observations.at(-1)
    if (last) last.interrupted = true
    this.status = "paused"
    this.audio.stopScheduled()
    this.emit()
  }

  toggle(now = performance.now()) {
    if (this.status === "playing") this.pause()
    else this.play(now)
  }

  /** Back to the top, everything cleared. */
  restart() {
    this.audio.stopScheduled()
    this.status = "idle"
    this.pos = this.startPos
    this.notes.forEach((n) => {
      n.result = null
      n.delta = 0
    })
    this.missIdx = 0
    this.full = true
    this.stepIndex = 0
    this.observations.length = 0
    this.got.clear()
    this.offset = null
    this.score = this.combo = this.maxCombo = this.errors = 0
    this.counts = { perfect: 0, good: 0, miss: 0, wrong: 0 }
    this.wrongMidi = null
    this.result = null
    this.last = null
    this.fx = []
    this.bar = 0
    this.updateLit()
    this.emit()
  }

  /** Jump to a bar (0-based). Pauses; the score starts over, and the run no longer counts as a full one. */
  seekBar(bar: number) {
    const wasPlaying = this.status === "playing"
    this.audio.stopScheduled()
    const at = Math.max(0, bar) * this.meter
    // a bar of run-up in rhythm mode, so the first notes don't come out of nowhere
    const pos = this.mode === "rhythm" ? at - this.meter : at
    this.restart()
    this.full = at <= this.first + EPS
    this.pos = this.full ? this.startPos : Math.max(this.startPos, pos)
    for (const n of this.notes) if (n.at < this.pos - EPS) n.result = "skip"
    this.stepIndex = this.steps.findIndex((s) => s[0].at >= this.pos - EPS)
    if (this.stepIndex < 0) this.stepIndex = this.steps.length
    this.status = wasPlaying ? "paused" : "idle"
    this.bar = this.barAt(this.pos)
    this.updateLit()
    this.emit()
  }

  setSpeed(speed: number, now = performance.now()) {
    if (speed === this.speed) return
    if (this.status === "playing") {
      this.advanceTo(now)
      this.speed = speed
      this.audio.stopScheduled()
      this.reanchor(now)
      this.rewindAudio()
    } else this.speed = speed
  }

  setMetronome(on: boolean) {
    this.metronome = on
    this.clickBeat = Math.ceil(this.pos - EPS)
  }

  // ---------------------------------------------------------------- clock

  private reanchor(now: number) {
    this.anchor = { perf: now, pos: this.pos, audio: this.audio.now() }
  }

  /** Re-sync what the app plays with the current position. */
  private rewindAudio() {
    this.autoIdx = lowerBound(this.auto, this.pos - EPS)
    this.clickBeat = Math.ceil(this.pos - EPS)
  }

  /** wait mode: the clock stops at the next group of notes until they're played */
  private freezeAt() {
    if (this.mode !== "wait") return Infinity
    return this.steps[this.stepIndex]?.[0].at ?? Infinity
  }

  /** Song position at a moment (performance.now() time), as if nothing stopped it. */
  private posAt(t: number) {
    return this.anchor.pos + ((t - this.anchor.perf) / 1000) * this.bps
  }

  private advanceTo(now: number) {
    this.pos = Math.max(this.anchor.pos, Math.min(this.posAt(now), this.freezeAt()))
  }

  /** Call every frame. */
  tick(now: number) {
    if (this.status !== "playing") return
    this.advanceTo(now)
    this.scheduleAudio()
    if (this.mode === "rhythm") this.sweepMisses(this.pos, now)
    this.updateLit()
    this.bar = this.barAt(this.pos)
    const done =
      this.mode === "wait"
        ? this.stepIndex >= this.steps.length && this.pos >= this.end
        : this.pos >= this.end + 0.5 * this.bps
    if (done) this.finish()
    this.emit()
  }

  private barAt(pos: number) {
    return pos < 0 ? 0 : Math.floor(pos / this.meter + EPS) + 1
  }

  private audioAt(beat: number) {
    return this.anchor.audio + (beat - this.anchor.pos) / this.bps - this.audio.latency()
  }

  private scheduleAudio() {
    const until = Math.min(this.pos + LOOKAHEAD * this.bps, this.freezeAt())
    const now = this.audio.now()
    const shift = this.offset ?? 0
    while (this.autoIdx < this.auto.length && this.auto[this.autoIdx].at < until - EPS) {
      const n = this.auto[this.autoIdx++]
      if (n.result === "skip") continue
      // what the app plays under you is softer than a demo
      const velocity = this.mode === "listen" ? (n.hand === "left" ? 0.5 : 0.62) : n.hand === "left" ? 0.4 : 0.46
      this.audio.schedule(
        [{ at: 0, dur: (n.dur / this.bps) * 0.92, midi: n.midi + shift, velocity }],
        Math.max(now, this.audioAt(n.at))
      )
    }
    if (!this.metronome) return
    while (this.clickBeat < until - EPS) {
      const b = this.clickBeat++
      this.audio.click(Math.max(now, this.audioAt(b)), mod(b, this.meter) === 0)
    }
  }

  private finish() {
    this.status = "done"
    const total = this.mine.length
    const accuracy =
      this.mode === "rhythm"
        ? total
          ? (this.counts.perfect + this.counts.good * GOOD_WEIGHT) / total
          : 0
        : this.mode === "wait"
          ? total
            ? Math.max(0, 1 - this.errors / total)
            : 1
          : 1
    const r = {
      mode: this.mode,
      full: this.full,
      score: this.score,
      maxCombo: this.maxCombo,
      ...this.counts,
      errors: this.errors,
      accuracy,
      total,
    }
    this.result = { ...r, grade: gradeFor(r) }
    this.updateLit()
    const done = this.result
    this.finishListeners.forEach((l) => l(done))
  }

  // ---------------------------------------------------------------- judging

  /** A key went down. t = performance.now() of the key press. */
  press(midi: number, t = performance.now()) {
    if (this.status !== "playing") return
    if (this.mode === "wait") this.pressWait(midi, t)
    else if (this.mode === "rhythm") this.pressRhythm(midi, t)
    this.updateLit()
    this.emit()
  }

  private pushFx(midi: number, kind: Fx["kind"], t: number) {
    this.fx = this.fx.filter((f) => t - f.t < 1200)
    this.fx.push({ midi, kind, t })
    this.last = { kind, seq: (this.last?.seq ?? 0) + 1 }
  }

  private countIn() {
    if (this.mode === "listen" || this.status !== "playing") return null
    const left = this.first - this.pos
    if (left <= EPS || left > Math.min(4, this.meter) + EPS) return null
    return Math.ceil(left - EPS)
  }

  private liveAccuracy() {
    const { perfect, good, miss } = this.counts
    const judged = perfect + good + miss
    return judged ? (perfect + good * GOOD_WEIGHT) / judged : 1
  }

  private matches(n: GameNote, midi: number) {
    return this.offset == null ? mod12(n.midi) === mod12(midi) : n.midi + this.offset === midi
  }

  private pressWait(midi: number, t: number) {
    const step = this.steps[this.stepIndex]
    if (!step) return
    // A two-hand octave can start with either hand. Prefer the nearest matching key.
    const hit = step.filter((n) => !this.got.has(n.id) && this.matches(n, midi))
      .sort((a, b) => Math.abs(a.midi - midi) - Math.abs(b.midi - midi))[0]
    if (!hit) {
      // pressing again what you just played (or a key you already hold in this chord) isn't a mistake
      const prev = this.steps[this.stepIndex - 1] ?? []
      if ([...step, ...prev].some((n) => this.offset != null && n.midi + this.offset === midi)) return
      this.errors++
      observe(this.observations, this.stepIndex, t, midi)
      this.combo = 0
      this.wrongMidi = midi
      this.pushFx(midi, "wrong", t)
      return
    }
    if (this.offset == null) this.offset = midi - hit.midi
    this.got.add(hit.id)
    observe(this.observations, hit.step, t)
    hit.result = "perfect"
    this.combo++
    this.maxCombo = Math.max(this.maxCombo, this.combo)
    this.wrongMidi = null
    this.pushFx(midi, "hit", t)
    if (step.every((n) => this.got.has(n.id))) {
      const frozen = this.pos >= this.freezeAt() - EPS
      this.stepIndex++
      this.got.clear()
      // the clock was stopped on this group: it moves on from here, now
      if (frozen) this.reanchor(t)
    }
  }

  private pressRhythm(midi: number, t: number) {
    const p = this.posAt(t)
    // a slow frame may not have counted the notes that went by before this key: do it first, in order
    this.sweepMisses(p, t)
    const win = (GOOD_MS / 1000) * this.bps
    let hit: GameNote | null = null
    for (let i = this.missIdx; i < this.mine.length; i++) {
      const n = this.mine[i]
      if (n.at - p > win) break
      if (n.result || p - n.at > win) continue
      if (hit && n.step !== hit.step) break
      if (this.matches(n, midi) && (!hit || Math.abs(n.midi - midi) < Math.abs(hit.midi - midi))) {
        hit = n
        if (this.offset != null || n.midi === midi) break
      }
    }
    if (!hit) {
      this.counts.wrong++
      const pending = this.mine[this.missIdx]
      if (pending) observe(this.observations, pending.step, t, midi)
      this.combo = 0
      this.pushFx(midi, "wrong", t)
      return
    }
    if (this.offset == null) this.offset = midi - hit.midi
    const delta = ((p - hit.at) / this.bps) * 1000
    const j = Math.abs(delta) <= PERFECT_MS ? "perfect" : "good"
    hit.result = j
    observe(this.observations, hit.step, t)
    hit.delta = delta
    this.counts[j]++
    this.combo++
    this.maxCombo = Math.max(this.maxCombo, this.combo)
    this.score += POINTS[j] * multiplierFor(this.combo)
    this.pushFx(midi, j, t)
  }

  /** Notes that went past the line (at song position p) without being played. */
  private sweepMisses(p: number, now: number) {
    const late = (GOOD_MS / 1000) * this.bps
    while (this.missIdx < this.mine.length) {
      const n = this.mine[this.missIdx]
      if (n.result) {
        this.missIdx++
        continue
      }
      if (p - n.at <= late) break
      n.result = "miss"
      const missed = this.observations[n.step] ??= { misses: 0 }
      missed.misses++
      this.counts.miss++
      this.combo = 0
      this.pushFx(n.midi + this.shift, "miss", now)
      this.missIdx++
    }
  }

  // ---------------------------------------------------------------- keys to light

  private updateLit() {
    const lit: Lit[] = []
    const shift = this.shift
    const add = (n: GameNote, tone: LitTone) => lit.push({ noteId: n.id, midi: n.midi + shift, tone, finger: n.mine ? n.finger : undefined, mine: n.mine })

    if (this.status !== "done") {
      if (this.mode === "wait") {
        this.steps[this.stepIndex + 1]?.forEach((n) => add(n, "scale"))
        this.steps[this.stepIndex]?.forEach((n) => add(n, this.got.has(n.id) ? "done" : "next"))
      } else {
        const p = this.pos
        const soon = this.mode === "rhythm" ? 0.6 : 0
        for (let i = lowerBound(this.notes, p - this.maxDur - EPS); i < this.notes.length; i++) {
          const n = this.notes[i]
          if (n.at > p + soon + EPS) break
          const sounding = p >= n.at - EPS && p < n.at + n.dur - EPS
          if (!n.mine) {
            if (sounding) add(n, "scale")
          } else if (this.mode === "listen") {
            if (sounding) add(n, "target")
          } else if (n.result === "perfect" || n.result === "good") {
            if (sounding) add(n, "done")
          } else if (!n.result && (sounding || n.at > p)) add(n, "next")
        }
      }
    }
    // later entries win on the same key: mine over the app's, "next" over the rest
    const rank: Record<LitTone, number> = { scale: 0, done: 1, target: 2, next: 3 }
    const byKey = new Map<number, Lit>()
    for (const l of lit) {
      const cur = byKey.get(l.midi)
      if (!cur || rank[l.tone] > rank[cur.tone]) byKey.set(l.midi, l)
    }
    const out = [...byKey.values()].sort((a, b) => a.midi - b.midi)
    const key = out.map((l) => `${l.noteId}:${l.midi}${l.tone[0]}`).join(",")
    if (key === this.litKey) return
    this.litKey = key
    this.lit = out
  }

  /** A preview isn't a chord. In rhythm mode aim at the earliest pending onset per hand. */
  tutorNotes(): TutorNote[] {
    const targets: TutorNote[] = []
    for (const hand of ["left", "right"] as const) {
      const mine = this.lit.filter((l) => l.mine && l.tone !== "scale" && this.notes[l.noteId].hand === hand)
      const pending = mine.filter((l) => l.tone === "next")
      const step = Math.min(...pending.map((l) => this.notes[l.noteId].step))
      for (const l of mine) {
        if (!l.finger || (l.tone === "next" && this.notes[l.noteId].step !== step)) continue
        const state = l.tone === "target" ? "down" : l.tone === "done" ? "rest" : undefined
        const note = this.notes[l.noteId]
        const target: TutorNote = { hand, midi: l.midi, finger: l.finger, state }
        if (state === "down") target.onset = note.at
        const next = this.steps[note.step + 1]?.filter((n) => n.hand === hand)
        if (next?.length === 1 && next[0].at <= note.at + note.dur + EPS) {
          const pass = thumbPass(target, next[0].midi + this.shift, next[0].finger)
          if (pass) target.passTo = pass
        }
        targets.push(target)
      }
    }
    const step = this.steps[this.stepIndex]
    if (step && !targets.length && (this.status === "idle" || this.pos < this.first)) {
      return melodyTutor(step, this.shift).map((n) => ({ ...n, state: "rest" }))
    }
    if (this.mode === "wait" && step && targets.length && this.status !== "done") {
      const at = step[0].at
      const previous = this.mine.slice(lowerBound(this.mine, at - this.maxDur), lowerBound(this.mine, at))
      targets.push(...sustainedFingers(previous, targets, at, this.shift))
    }
    return targets
  }

  /** Index of the first note that starts at or after `at`. */
  firstFrom(at: number) {
    return lowerBound(this.notes, at)
  }

  /** Which held keys the keyboard paints green right now (the rest turn red). Null = don't judge. */
  keyJudge(): { pcs: number[]; midis: number[] } | null {
    if (this.mode === "listen" || this.status !== "playing") return null
    if (this.mode === "rhythm") return { pcs: [], midis: this.lit.filter((l) => l.mine).map((l) => l.midi) }
    const cur = this.steps[this.stepIndex] ?? []
    // before the first note any octave goes
    if (this.offset == null) return { pcs: cur.map((n) => mod12(n.midi)), midis: [] }
    const shift = this.offset
    const prev = this.steps[this.stepIndex - 1] ?? []
    return { pcs: [], midis: [...cur, ...prev].map((n) => n.midi + shift) }
  }
}

const mod = (a: number, b: number) => ((a % b) + b) % b

function lowerBound(notes: { at: number }[], at: number) {
  let lo = 0
  let hi = notes.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (notes[mid].at < at) lo = mid + 1
    else hi = mid
  }
  return lo
}
