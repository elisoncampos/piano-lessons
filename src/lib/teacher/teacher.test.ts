import { describe, expect, it } from "vitest"
import { ODE, RITMO } from "@/content/pieces"
import { SCALE_TYPES } from "@/lib/music/scales"
import { CHORD_TYPES, inversionCount } from "@/lib/music/chords"
import { assess, diagnose, observe, type Observation } from "./assessment"
import { buildCourse, clip, goalKey, phrase, type Course, type Goal, type Window } from "./course"
import { keyboardGuide } from "./guide"
import {
  afterDays,
  dailyTasks,
  emptyProfile,
  forSkill,
  nextPhase,
  phases,
  recordAttempt,
  reviewWindow,
  today,
  type Task,
} from "./plan"

const song = { kind: "song", id: "ode", hands: "right" } as const
const scale = { kind: "scale", root: 0, type: "major", hands: "right" } as const
const chord = { kind: "chord", root: 0, type: "maj", hands: "right", inversion: 0 } as const
const make = (goal: Goal) => buildCourse(goal, ODE, [36, 96], "letter", "br")!
const ode = make(song)
const fresh = () => emptyProfile(song, ode.title)
const now = new Date(2026, 11, 19, 14, 35).getTime()
const traceAt = (...times: number[]): Observation[] => times.map((first) => ({ first, last: first, misses: 0 }))
function smooth(course: Course, window: Window) {
  return traceAt(...clip(course, window).map((s) => s.at * 400))
}
const start: Task = { title: "Diagnóstico", ...phrase(ode, 0), level: 4 }

describe("teacher courses", () => {
  it("makes hand-specific, bar-aligned phrases and keeps positions in the original song", () => {
    expect(phrase(ode, 0)).toEqual({ from: 0, to: 8 })
    const next = phrase(ode, 8)
    expect(next).toEqual({ from: 8, to: 15 })
    expect(clip(ode, next)[0]).toMatchObject({ at: 0, notes: [{ at: 0, midi: 60 }] })
    expect(ode.steps[8].at).toBe(8)
    const both = make({ ...song, hands: "both" })
    expect(both.targets.hands).toContain(0)
    expect(ode.targets.hands).toBeUndefined()
    expect(goalKey(song)).not.toBe(goalKey(both.goal))
    expect(buildCourse(song, undefined, [36, 96], "letter", "br")).toBeNull()
  })
  it("finds the thumb transition for each hand and provides fingers on every scale", () => {
    expect(make(scale).targets.crossing).toContain(3)
    expect(make({ ...scale, hands: "left" }).targets.crossing).toContain(5)
    for (const type of SCALE_TYPES) {
      for (const hands of ["right", "left"] as const) {
        const c = make({ ...scale, type: type.id, hands })
        expect(c.steps.every((s) => s.notes[0].finger && s.notes[0].hand === hands)).toBe(true)
        expect(c.steps[0].notes[0].midi).toBe(c.steps.at(-1)!.notes[0].midi)
      }
    }
  })
  it("uses the same shape for the arpeggio and the block including inversions", () => {
    const inv = make({ ...chord, inversion: 1 })
    expect(inv.steps.at(-1)!.notes.map((n) => n.midi)).toEqual([64, 67, 72])
    expect(goalKey(inv.goal)).not.toBe(goalKey(chord))
    for (const type of CHORD_TYPES) {
      for (let inversion = 0; inversion < inversionCount(type); inversion++) {
        const c = make({ ...chord, type: type.id, inversion })
        const block = c.steps.at(-1)!.notes
        expect(block.length).toBeGreaterThan(1)
        expect(c.steps.slice(0, -1).map((s) => s.notes[0].midi)).toEqual(block.map((n) => n.midi))
        expect(c.targets.chord).toContain(c.steps.length - 1)
      }
    }
  })
  it("removes the key light, the hand and then the finger marks without leaking the answer during recall", () => {
    const c = make(scale)
    const view = (level: number, demo = false) => keyboardGuide(c, c.steps, 2, level, 12, [], "letter", demo)
    expect(view(1).marks[76]).toMatchObject({ finger: 3, label: "E", tone: "next" })
    expect(view(1).tutor?.[0].passTo).toEqual({ midi: 77, finger: 1 })
    expect(view(2).marks).toEqual({})
    expect(view(2).tutor?.[0].finger).toBe(3)
    expect(view(3).marks[76]).toEqual({ tone: "finger", finger: 3, label: undefined })
    for (const level of [3, 4, 5]) expect(view(level).tutor).toBeUndefined()
    for (const level of [4, 5]) expect(view(level).marks).toEqual({})
    expect(view(1, true).tutor?.[0].state).toBe("down")
    expect(view(1, true).judgePcs).toBeNull()
  })
})

describe("diagnosis", () => {
  it("keeps the learner's octave when isolating a mistake", () => {
    const trace = smooth(ode, start)
    observe(trace, 2, 710, 72)
    const shifted = assess(ode, start, trace, 4, false, 12)
    expect(shifted.trouble).toMatchObject({ index: 2, offset: 12, wrong: 72 })
    expect(reviewWindow(ode, shifted.trouble!)).toEqual({ from: 0, to: 5, offset: 12 })
  })
  it("recognizes pauses and rushing relative to the beat while respecting long notes", () => {
    const c = buildCourse({ ...song, id: RITMO.id }, RITMO, [36, 96], "letter", "br")!
    const w = { from: 0, to: c.steps.length }
    const r = assess(c, w, smooth(c, w), 4, false)
    expect(r.rhythm).toBe(100)
    expect(r.trouble).toBeUndefined()
    const slow = diagnose(ode.steps, traceAt(0, 400, 800, 2000, 2400), 8)
    expect(slow.issues).toEqual([{ index: 11, kind: "pause", ms: 1200, expected: 400, misses: 0 }])
    expect(diagnose(ode.steps, traceAt(0, 400, 800, 950, 1350), 0).issues[0]).toMatchObject({
      index: 3,
      kind: "rush",
    })
  })
  it("excludes a demonstration or correction from the timing comparison", () => {
    const trace = traceAt(0, 300, 600, 3000, 3300, 3600, 3900)
    trace[2].interrupted = true
    expect(diagnose(ode.steps, trace, 0).issues).toEqual([])
    trace[2].interrupted = false
    observe(trace, 3, 900, 66)
    observe(trace, 3, 1400, 67)
    const r = assess(ode, { from: 0, to: 7 }, trace, 4, false)
    expect(r.issues).toEqual([{ index: 3, kind: "note", wrong: 67, misses: 2 }])
    expect(r.rhythm).toBe(100)
    expect(r.accuracy).toBe(78)
  })
  it("distinguishes a slow roll and keys released too early from a clean block", () => {
    const c = make(chord),
      w = { from: 3, to: 4 }
    const trace: Observation[] = []
    observe(trace, 0, 100)
    observe(trace, 0, 120)
    observe(trace, 0, 130)
    expect(assess(c, w, trace, 5, false).scores.chord).toBe(100)
    trace[0].separated = true
    expect(assess(c, w, trace, 5, false).trouble).toMatchObject({ kind: "together", index: 3 })
    trace[0].separated = false
    observe(trace, 0, 400)
    expect(assess(c, w, trace, 5, false).trouble).toMatchObject({ kind: "together", ms: 300 })
    expect(assess(c, w, trace, 5, false).scores.memory).toBe(0)
  })
  it("does not credit a thumb crossing when only its last note was played", () => {
    const c = make(scale)
    const w = { from: 3, to: 4 }
    expect(assess(c, w, traceAt(0), 1, false).scores.crossing).toBeUndefined()
    const drill = forSkill(c, "crossing", fresh())
    expect(assess(c, drill, smooth(c, drill), 1, false).scores.crossing).toBe(100)
  })
})
describe("daily plan and recall", () => {
  it("reviews a difficult spot immediately and retests it after other tasks", () => {
    const p = fresh()
    const first = dailyTasks(ode, p, today(p, now), now)[0]
    const trace = smooth(ode, first)
    observe(trace, 2, 700, 60)
    const r = assess(ode, first, trace, 1, false)
    const saved = recordAttempt(p, first, r, now, ode.steps.length)
    expect(p.history).toHaveLength(0)
    expect(saved.skills.notes?.due).toBe(afterDays(now, 0))
    expect(nextPhase(today(saved, now))).toBe(1)
    const review = dailyTasks(ode, saved, today(saved, now), now)[1]
    expect(review).toMatchObject(reviewWindow(ode, r.trouble!))
    const clean = recordAttempt(
      saved,
      review,
      assess(ode, review, smooth(ode, review), 1, false),
      now,
      ode.steps.length
    )
    expect(clean.trouble).toHaveLength(0)
    expect(dailyTasks(ode, clean, today(clean, now), now)[5]).toMatchObject({ from: 0, to: 6 })
    expect(nextPhase(today(clean, afterDays(now, 1)))).toBe(0)
  })
  it("never credits a hint as memory and spaces successful independent attempts", () => {
    const trace = smooth(ode, start)
    const helped = assess(ode, start, trace, 5, true)
    expect(helped.assisted).toBe(true)
    expect(helped.scores.memory).toBeUndefined()
    const plain = assess(ode, start, trace, 5, false)
    expect(plain.scores.full).toBeUndefined()
    let p = fresh()
    let time = now
    for (const days of [1, 3, 7, 14, 14]) {
      p = recordAttempt(p, start, plain, time, ode.steps.length)
      const due = afterDays(time, days)
      expect(p.skills.memory?.due).toBe(due)
      const sameDay = recordAttempt(p, start, plain, time + 10000, ode.steps.length)
      expect(sameDay.skills.memory?.due).toBe(due)
      time = due
    }
    expect(p.skills.memory?.independent).toBe(5)
    const external = recordAttempt(
      p,
      { ...start, external: true },
      assess(ode, start, trace, 1, true),
      now,
      ode.steps.length
    )
    expect(external.level).toBe(5)
    expect(external.daily).toBeUndefined()
    expect(external.skills.memory).toEqual(p.skills.memory)
  })
  it("keeps a short list of missed positions and a bounded history", () => {
    let p = fresh()
    const trace = smooth(ode, start)
    observe(trace, 2, 400, 60)
    observe(trace, 3, 800, 64)
    const report = assess(ode, start, trace, 1, false)
    for (let i = 0; i < 36; i++) p = recordAttempt(p, start, report, now + i, ode.steps.length)
    expect(p.history).toHaveLength(30)
    expect(p.trouble.map((t) => t.index)).toEqual([2, 3])
  })
  it.each([true, false])("advances only after unaided recall (hint = %s)", (hint) => {
    let p = fresh()
    expect(phases.reduce((n, t) => n + t.minutes, 0)).toBe(20)
    for (let i = 0; i < 6; i++) {
      const daily = today(p, now)
      expect(nextPhase(daily)).toBe(i)
      const t = dailyTasks(ode, p, daily, now)[i]
      const result = assess(ode, t, smooth(ode, t), t.level, hint && i === 4)
      p = recordAttempt(p, t, result, now, ode.steps.length, 20)
    }
    expect(nextPhase(p.daily)).toBe(-1)
    expect(p.cursor).toBe(hint ? 0 : 8)
    const tomorrow = afterDays(now, 1)
    const next = dailyTasks(ode, p, today(p, tomorrow), tomorrow)[0]
    expect(next.from).toBe(p.cursor)
    if (!hint) expect(next.level).toBe(1)
    expect(p.daily?.seconds?.[3]).toBe(20)
  })
})
