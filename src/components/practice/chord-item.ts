import type { ReactNode } from "react"

import { chordMarks, fingersByNote, spellingLabels } from "@/components/piano/marks"
import {
  bassToneForInversion,
  chordSymbol,
  chordWords,
  INVERSION_NAMES,
  voicing,
  type BuiltChord,
  type ChordStyle,
} from "@/lib/music/chords"
import { detect } from "@/lib/music/detect"
import { formatNote, mod12, neutralSpelling, type Notation } from "@/lib/music/notes"
import type { Marks } from "@/store/keyboard-view"

export interface TargetItem {
  prompt: ReactNode
  caption?: ReactNode
  chip: string
  pcs: number[]
  bassPc: number | null
  spelling: Record<number, string>
  hintMarks: Marks
  /** voicing used for the hint / audio */
  notes: number[]
}

/** Turns a chord into a practice target. inversion = null → any position accepted. */
export function chordTarget(
  chord: BuiltChord,
  style: ChordStyle,
  notation: Notation,
  opts: { inversion?: number | null; caption?: ReactNode; prompt?: ReactNode } = {}
): TargetItem {
  const inv = opts.inversion ?? null
  const bass = inv != null ? bassToneForInversion(chord, inv) : null
  const symbol = chordSymbol(chord, style, notation, bass?.spelled ?? null)
  const notes = voicing(chord, inv ?? 0, 60)
  return {
    prompt: opts.prompt ?? symbol,
    caption:
      opts.caption ??
      `${chordWords(chord)}${inv ? ` · ${INVERSION_NAMES[inv]}` : ""}`,
    chip: symbol,
    pcs: chord.pcs,
    bassPc: bass ? bass.pc : null,
    spelling: spellingLabels(chord.tones, notation),
    hintMarks: chordMarks(notes, chord, "note", notation, "target", {}, fingersByNote(notes)),
    notes,
  }
}

/** Short name for what the player held (chord symbol, or note names). */
export function describePlayed(notes: number[], style: ChordStyle, notation: Notation) {
  const d = detect(notes)
  if (d.kind === "chord" || (d.kind === "interval" && d.matches.length)) {
    const m = d.matches[0]
    return chordSymbol(m.chord, style, notation, m.bass)
  }
  return [...new Set(notes.map(mod12))]
    .map((pc) => formatNote(neutralSpelling(pc), notation))
    .join(" ")
}
