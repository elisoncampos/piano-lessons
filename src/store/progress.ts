import type { Position } from "@/lib/teacher/path"
import { completed } from "./journal"
import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"
import { guestStorage } from "./guest"

interface ProgressState {
  positions: Record<string, Position>
  entry?: string
  place: (entry: string) => void
  savePosition: (id: string, step: number, guided?: boolean) => void
  lessonsDone: Record<string, number>
  bestStreak: Record<string, number>
  /** scale study: "rootPc:scaleId" → step id → when it was done */
  scaleSteps: Record<string, Record<string, number>>
  markLesson: (id: string, title?: string) => void
  markScaleStep: (scale: string, step: string) => void
  resetLesson: (id: string) => void
  recordStreak: (mode: string, streak: number) => void
}

export const useProgress = create<ProgressState>()(
  persist(
    (set) => ({
      lessonsDone: {},
      positions: {},
      place: (entry) => set({ entry }),
      savePosition: (id, step, guided) =>
        set((s) => {
          const positions = { ...s.positions }
          if (step === 0 && !guided) delete positions[id]
          else positions[id] = { step, at: Date.now(), guided }
          return { positions }
        }),
      bestStreak: {},
      scaleSteps: {},
      markLesson: (id, title = id) => {
        const at = Date.now()
        set((s) => {
          const positions = { ...s.positions }
          delete positions[id]
          return { positions, lessonsDone: { ...s.lessonsDone, [id]: at } }
        })
        completed({ kind: "lesson", title, lesson: id, at })
      },
      markScaleStep: (scale, step) =>
        set((s) =>
          s.scaleSteps[scale]?.[step]
            ? s
            : { scaleSteps: { ...s.scaleSteps, [scale]: { ...s.scaleSteps[scale], [step]: Date.now() } } }
        ),
      resetLesson: (id) =>
        set((s) => {
          const next = { ...s.lessonsDone }
          delete next[id]
          return { lessonsDone: next }
        }),
      recordStreak: (mode, streak) =>
        set((s) =>
          streak > (s.bestStreak[mode] ?? 0) ? { bestStreak: { ...s.bestStreak, [mode]: streak } } : s
        ),
    }),
    { storage: createJSONStorage(() => guestStorage), name: "tonica-progress", version: 1 }
  )
)
