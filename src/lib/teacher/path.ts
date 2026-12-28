import {
  readings,
  foundations,
  foundationFor,
  placement,
  checkpoint,
  type Foundation,
  type Round,
} from "@/content/foundations"
import { LESSONS } from "@/content/lessons"
import { goalKey, type Goal } from "./course"
import type { Report } from "./assessment"
import { afterDays, type Profile, type Task } from "./plan"

export type Position = { step: number; at: number; guided?: boolean }
export const foundationGoal = (unit: Foundation): Goal => ({
  kind: "song",
  id: unit.music.id,
  hands: unit.music.notes.some((n) => n.hand === "left")
    ? unit.music.notes.some((n) => n.hand === "right")
      ? "both"
      : "left"
    : "right",
})

export function resumeStep(id: string, position?: Position) {
  if (!position) return 0
  const unit = foundationFor(id)
  if (unit && !position.guided) return unit.legacy[position.step] ?? 0
  return position.step
}

export function coursePath(
  done: Record<string, number>,
  positions: Record<string, Position>,
  entry?: string
) {
  const start = Math.max(
    0,
    LESSONS.findIndex((l) => l.id === entry)
  )
  const resume = LESSONS.slice(start)
    .filter((l) => positions[l.id] && l.steps[resumeStep(l.id, positions[l.id])])
    .sort((a, b) => positions[b.id].at - positions[a.id].at)[0]
  const next = resume ?? LESSONS.slice(start).find((l) => !done[l.id])
  return { resume, next, start }
}

export function lessonTask(step: Round, test = false): Task {
  return {
    title: test ? "Teste inicial · " + step.title : step.title,
    from: step.from,
    to: step.to,
    level: step.check ? 5 : 1,
    lesson: true,
  }
}

export function placementResult(index: number, report: Pick<Report, "assisted" | "errors">) {
  const passed = !report.errors && !report.assisted
  const finished = !passed || index === placement.length - 1
  // Failing the very first probe includes the introductory hand setup.
  const recommended = passed ? foundations[index + 2] : index === 0 ? foundations[0] : placement[index]
  return { passed, finished, recommended }
}

export function recommendation(unit: Foundation, profiles: Record<string, Profile>, now: number) {
  const profile = profiles[goalKey(foundationGoal(unit))]
  const step = unit.steps[checkpoint(unit)]
  const checks = profile?.history.filter((h) => h.title === step.title)
  if (!checks?.length) return
  const check = checks[0]
  // Same-day repetitions count as practice, not another spaced recall.
  const intervals = [1, 3, 7, 14]
  let due = 0,
    streak = 0
  for (const h of checks.reverse()) {
    if (h.errors || h.assisted) {
      streak = 0
      due = h.at
    } else if (h.at >= due) {
      due = afterDays(h.at, intervals[Math.min(streak++, intervals.length - 1)])
    }
  }
  if (due > now) return
  return {
    unit,
    at: check.at,
    priority: check.errors ? 2 : check.assisted ? 1 : 0,
    reason: check.errors
      ? "Vamos corrigir as notas que confundiram você."
      : check.assisted
        ? "Da última vez você usou uma pista. Tente agora sem ajuda."
        : "Vamos conferir o que ficou na memória?",
  }
}

export function nextReview(done: Record<string, number>, profiles: Record<string, Profile>, now: number) {
  return [...foundations, ...readings]
    .filter((unit) => done[unit.id])
    .map((unit) => recommendation(unit, profiles, now))
    .filter((r) => r !== undefined)
    .sort((a, b) => b.priority - a.priority || a.at - b.at)[0]
}
