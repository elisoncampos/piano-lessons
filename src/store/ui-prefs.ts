import { create } from "zustand"
import { persist } from "zustand/middleware"

/** Remembers what you last picked on each page. */
interface UiPrefs {
  scaleRoot: number
  scaleId: string
  scaleLabels: "note" | "degree"
  harmonySize: 3 | 4
  chordRoot: number
  chordType: string
  set: (patch: Partial<Omit<UiPrefs, "set">>) => void
}

export const useUiPrefs = create<UiPrefs>()(
  persist(
    (set) => ({
      scaleRoot: 0,
      scaleId: "major",
      scaleLabels: "note",
      harmonySize: 3,
      chordRoot: 0,
      chordType: "maj",
      set: (patch) => set(patch),
    }),
    { name: "tonica-ui", version: 1 }
  )
)
