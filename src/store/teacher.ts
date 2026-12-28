import { completed } from "./journal"
import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"
import { guestStorage } from "./guest"
import { buildCourse, goalKey, type Goal } from "@/lib/teacher/course"
import { emptyProfile, recordAttempt, type Profile, type Task } from "@/lib/teacher/plan"
import { assess, type Observation, type Report } from "@/lib/teacher/assessment"
import type { Piece } from "@/lib/music/melody"
import { keyboardRange, useSettings } from "./settings"

interface TeacherState {
  goal: Goal | null
  profiles: Record<string, Profile>
  choose: (goal: Goal) => void
  save: (goal: Goal, title: string, length: number, task: Task, report: Report, seconds?: number) => void
  newSession: (goal: Goal) => void
}

export const useTeacher = create<TeacherState>()(
  persist(
    (set) => ({
      goal: null,
      profiles: {},
      choose: (goal) => set({ goal }),
      save: (goal, title, length, task, report, seconds) => {
        const at = Date.now()
        set((state) => {
          const id = goalKey(goal)
          const profile = state.profiles[id] ?? emptyProfile(goal, title)
          const updated = recordAttempt(profile, task, report, at, length, seconds)
          return { profiles: { ...state.profiles, [id]: { ...updated, title } } }
        })
        if (task.lesson) return
        completed({
          kind: goal.kind,
          title,
          at,
          accuracy: report.accuracy,
          assisted: report.assisted,
          seconds,
        })
      },
      newSession: (goal) =>
        set((state) => {
          const id = goalKey(goal)
          const profile = state.profiles[id]
          if (!profile) return state
          return { profiles: { ...state.profiles, [id]: { ...profile, daily: undefined } } }
        }),
    }),
    { storage: createJSONStorage(() => guestStorage), name: "tonica-professor", version: 1 }
  )
)

/** Import only complete exercises. The outside view had visible cues, so it
 * contributes evidence without changing the selected goal or daily stage. */
export function recordGuided(
  goal: Goal,
  title: string,
  trace: Observation[],
  detail: {
    piece?: Piece
    descending?: boolean
    firstMidi?: number
    result?: { errors: number; accuracy: number }
  } = {}
) {
  const { keyboardSize, notation, chordStyle } = useSettings.getState()
  const course = buildCourse(goal, detail.piece, keyboardRange(keyboardSize), notation, chordStyle)
  if (!course || !trace.length || trace.length > course.steps.length) return
  if (goal.kind === "song" && (trace.length !== course.steps.length || trace.findIndex((hit) => !hit) >= 0))
    return
  const from = detail.descending || goal.kind === "chord" ? course.steps.length - trace.length : 0
  const task = { title, from, to: from + trace.length, level: 1, external: true }
  const shift = detail.firstMidi == null ? 0 : detail.firstMidi - course.steps[from].notes[0].midi
  const report = assess(course, task, trace, 1, true, shift % 12 === 0 ? shift : 0)
  if (detail.result) {
    report.errors = detail.result.errors
    report.accuracy = Math.round(detail.result.accuracy * 100)
    report.scores.notes = report.accuracy
    report.scores.full = Math.min(report.scores.full ?? 100, report.accuracy)
  }
  useTeacher.getState().save(goal, course.title, course.steps.length, task, report)
}
