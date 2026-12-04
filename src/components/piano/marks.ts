import type { BuiltChord } from "@/lib/music/chords"
import { chordHands } from "@/lib/music/fingering"
import { formatNote, mod12, type Notation } from "@/lib/music/notes"
import type { BuiltScale } from "@/lib/music/scales"
import type { Marks, MarkTone } from "@/store/keyboard-view"

export type MarkLabelMode = "note" | "degree" | "none"

/** Highlights every note of a scale across the given range. */
export function scaleMarks(
  [start, end]: [number, number],
  scale: BuiltScale,
  mode: MarkLabelMode,
  notation: Notation
): Marks {
  const byPc = new Map(scale.notes.map((n) => [n.pc, n]))
  const marks: Marks = {}
  for (let m = start; m <= end; m++) {
    const n = byPc.get(mod12(m))
    if (!n) continue
    marks[m] = {
      tone: n.pc === scale.rootPc ? "root" : "scale",
      label:
        mode === "note"
          ? formatNote(n.spelled, notation)
          : mode === "degree"
            ? n.label
            : undefined,
    }
  }
  return marks
}

/** Marks a specific voicing (MIDI notes) of a chord. */
export function chordMarks(
  notes: number[],
  chord: BuiltChord,
  mode: MarkLabelMode,
  notation: Notation,
  tone: MarkTone = "target",
  base: Marks = {},
  fingers?: Record<number, number>
): Marks {
  const byPc = new Map(chord.tones.map((t) => [t.pc, t]))
  const marks: Marks = { ...base }
  for (const m of notes) {
    const t = byPc.get(mod12(m))
    marks[m] = {
      tone: t?.degree === 1 ? "root" : tone,
      label: !t
        ? undefined
        : mode === "note"
          ? formatNote(t.spelled, notation)
          : mode === "degree"
            ? t.label
            : undefined,
      finger: fingers?.[m],
    }
  }
  return marks
}

/** Finger numbers keyed by MIDI note (one hand if it fits, else bass in the left hand). */
export function fingersByNote(notes: number[]) {
  const plan = chordHands(notes)
  const out: Record<number, number> = {}
  plan.left?.notes.forEach((m, i) => (out[m] = plan.left!.fingers[i]))
  plan.right?.notes.forEach((m, i) => (out[m] = plan.right!.fingers[i]))
  return out
}

/** pc → spelled label, so held keys show contextual names (B♭ instead of A♯). */
export function spellingLabels(
  notes: { pc: number; spelled: Parameters<typeof formatNote>[0] }[],
  notation: Notation
) {
  const out: Record<number, string> = {}
  for (const n of notes) out[n.pc] = formatNote(n.spelled, notation)
  return out
}
