import { create } from "zustand"
import { persist } from "zustand/middleware"

interface ProgressState {
  lessonsDone: Record<string, number>
  bestStreak: Record<string, number>
  /** scale study: "rootPc:scaleId" → step id → when it was done */
  scaleSteps: Record<string, Record<string, number>>
  markLesson: (id: string) => void
  markScaleStep: (scale: string, step: string) => void
  resetLesson: (id: string) => void
  recordStreak: (mode: string, streak: number) => void
}

export const useProgress = create<ProgressState>()(
  persist(
    (set) => ({
      lessonsDone: {},
      bestStreak: {},
      scaleSteps: {},
      markLesson: (id) =>
        set((s) => ({ lessonsDone: { ...s.lessonsDone, [id]: Date.now() } })),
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
          streak > (s.bestStreak[mode] ?? 0)
            ? { bestStreak: { ...s.bestStreak, [mode]: streak } }
            : s
        ),
    }),
    { name: "tonica-progress", version: 1 }
  )
)
