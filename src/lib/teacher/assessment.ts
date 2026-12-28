import type { MelodyStep } from "@/lib/music/melody"
import { evennessScore } from "@/lib/evenness"
import type { Course, Skill, Window } from "./course"

export interface Observation {
  // First and last attack for an onset, in milliseconds. No finger data comes from MIDI.
  first?: number
  last?: number
  misses: number
  wrong?: number
  interrupted?: boolean
  separated?: boolean
}

export function observe(trace: Observation[], index: number, time: number, wrong?: number | null) {
  const hit = (trace[index] ??= { misses: 0 })
  if (wrong !== null && wrong !== undefined) {
    hit.misses++
    hit.wrong = wrong
  } else {
    hit.first ??= time
    hit.last = time
  }
}

export interface Trouble {
  index: number
  offset?: number
  kind: "note" | "pause" | "together" | "rush"
  ms?: number
  expected?: number
  wrong?: number
  misses: number
}

export interface Report {
  accuracy: number
  rhythm?: number
  errors: number
  count: number
  level: number
  assisted: boolean
  trouble?: Trouble
  issues: Trouble[]
  scores: Partial<Record<Skill, number>>
}

function median(values: number[]) {
  const list = values.toSorted((a, b) => a - b)
  const mid = Math.floor(list.length / 2)
  return (list[mid] + list[(list.length - 1) >> 1]) / 2
}

/** Compare each gap to the student's own pulse, adjusted for the written rhythm.
 * A wrong note or asking for a demonstration can add a long pause. Don't diagnose it twice. */
export function diagnose(steps: MelodyStep[], observations: Observation[], from: number) {
  const gaps: { i: number; ms: number; beats: number }[] = []
  const issues: Trouble[] = []
  for (const [i, hit] of observations.entries()) {
    const index = from + i
    if (hit.misses) issues.push({ index, kind: "note", wrong: hit.wrong, misses: hit.misses })
    if (hit.first == null || hit.last == null || hit.misses) continue
    if (hit.separated) {
      issues.push({ index, kind: "together", misses: 0 })
    } else if (!hit.interrupted && hit.last - hit.first > 185) {
      issues.push({ index, kind: "together", ms: Math.round(hit.last - hit.first), misses: 0 })
    }
    const prev = observations[i - 1]
    if (prev?.first == null || prev.misses || prev.interrupted || hit.interrupted) continue
    const ms = hit.first - prev.first
    const beats = steps[i].at - steps[i - 1].at
    if (ms > 0 && beats > 0) gaps.push({ i, ms, beats })
  }
  let rhythm: number | undefined
  if (gaps.length >= 3) {
    const pulses = gaps.map((g) => g.ms / g.beats)
    const pulse = median(pulses)
    rhythm = evennessScore(pulses)
    for (const { i, ms, beats } of gaps) {
      const expected = pulse * beats
      if (Math.abs(ms - expected) > Math.max(105, expected * 0.45)) {
        issues.push({
          index: from + i,
          kind: ms > expected ? "pause" : "rush",
          ms: Math.round(ms),
          expected: Math.round(expected),
          misses: 0,
        })
      }
    }
  }
  const severity = (t: Trouble) => t.misses * 100000 + Math.abs((t.ms ?? 0) - (t.expected ?? 0))
  return { issues: issues.sort((a, b) => severity(b) - severity(a)), rhythm }
}

export function assess(
  course: Course,
  window: Window,
  observations: Observation[],
  level: number,
  helped: boolean,
  offset = 0
): Report {
  const { from, to } = window
  const steps = course.steps.slice(from, to)
  const { issues, rhythm } = diagnose(steps, observations, from)
  if (offset) for (const issue of issues) issue.offset = offset
  const errors = observations.reduce((sum, hit) => sum + hit.misses, 0)
  const count = steps.reduce((sum, s) => sum + s.notes.length, 0)
  const accuracy = Math.round((100 * count) / (count + errors))
  const assisted = helped || level < 5
  const scores: Report["scores"] = { notes: accuracy }
  if (rhythm != null) scores.rhythm = rhythm
  const failures = new Set(issues.map((t) => t.index))
  for (const skill of ["hands", "chord", "crossing"] as const) {
    const targets = course.targets[skill]?.filter(
      (i) =>
        i < to &&
        i >= from &&
        (i > from || skill === "chord" || (skill === "hands" && course.steps[i].notes.length > 1))
    )
    if (targets?.length) {
      const clean = targets.filter((i) => !failures.has(i))
      scores[skill] = Math.round((100 * clean.length) / targets.length)
    }
  }
  const performance = Math.min(
    accuracy,
    rhythm ?? 100,
    scores.hands ?? 100,
    scores.chord ?? 100,
    scores.crossing ?? 100
  )
  if (!assisted) scores.memory = performance
  if (!from && to === course.steps.length) scores.full = performance
  return { accuracy, rhythm, count, errors, level, assisted, trouble: issues[0], issues, scores }
}
