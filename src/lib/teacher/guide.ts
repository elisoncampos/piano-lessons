import type { MelodyStep } from "@/lib/music/melody"
import { formatNote, mod12, neutralSpelling, type Notation } from "@/lib/music/notes"
import { melodyTutor, scaleTutor, thumbPass } from "@/lib/music/tutor"
import type { KeyboardView, Marks } from "@/store/keyboard-view"
import type { Course } from "./course"

export function keyboardGuide(
  course: Course,
  steps: MelodyStep[],
  i: number,
  level: number,
  offset: number,
  got: number[],
  notation: Notation,
  demo: boolean
): KeyboardView {
  const step = steps[i]
  if (!step) return { marks: {}, judgePcs: null }
  const marks: Marks = {}
  const notes = step.notes.filter((n) => demo || !got.includes(n.midi))
  const view: KeyboardView = {
    marks,
    judgePcs: demo ? null : [],
    judgeMidis: demo ? null : [...step.notes, ...(steps[i - 1]?.notes ?? [])].map((n) => n.midi + offset),
  }
  if (level <= 2) {
    if (course.goal.kind === "scale") {
      const line = steps.map((s) => s.notes[0])
      const tutor = scaleTutor(
        course.goal.hands,
        offset,
        line.map((n) => n.midi),
        line.map((n) => n.finger!),
        i
      )
      if (demo && tutor[0]) {
        tutor[0].state = "down"
        tutor[0].onset = step.at
      }
      view.tutor = tutor
    } else {
      view.tutor = melodyTutor(notes, offset, demo)
      for (const n of view.tutor) {
        const next = steps[i + 1]?.notes.filter((x) => x.hand === n.hand)
        if (next?.length === 1) n.passTo = thumbPass(n, next[0].midi + offset, next[0].finger)
      }
    }
  }
  if (level === 1 || level === 3) {
    for (const n of notes) {
      const pc = mod12(n.midi)
      marks[n.midi + offset] = {
        tone: level === 3 ? "finger" : demo ? "target" : "next",
        finger: n.finger,
        label: level === 1 ? formatNote(course.spelling[pc] ?? neutralSpelling(pc), notation) : undefined,
      }
    }
  }
  return view
}
