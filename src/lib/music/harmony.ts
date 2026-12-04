import { buildChord, CHORD_BY_ID, type BuiltChord, type ChordStyle } from "./chords"
import { accidentalSymbol, mod12, type Spelled } from "./notes"
import { buildScale } from "./scales"

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"]
const MAJOR_REF = [0, 2, 4, 5, 7, 9, 11]

const TRIAD_IDS = ["maj", "min", "dim", "aug"]
const TETRAD_IDS = ["maj7", "7", "m7", "m7b5", "dim7", "mMaj7", "maj7#5"]

export type HarmonicFunction = "T" | "SD" | "D"

export const FUNCTION_NAMES: Record<HarmonicFunction, string> = {
  T: "Tônica",
  SD: "Subdominante",
  D: "Dominante",
}

const MAJOR_FUNCTIONS: HarmonicFunction[] = ["T", "SD", "T", "SD", "D", "T", "D"]
const MINOR_FUNCTIONS: HarmonicFunction[] = ["T", "SD", "T", "SD", "D", "SD", "D"]

export interface DiatonicChord {
  index: number
  /** numeral with accidental, no quality: "I", "♭III" */
  numeral: string
  chord: BuiltChord
  func?: HarmonicFunction
}

function sameSet(a: number[], b: number[]) {
  if (a.length !== b.length) return false
  const sa = [...a].sort((x, y) => x - y)
  const sb = [...b].sort((x, y) => x - y)
  return sa.every((v, i) => v === sb[i])
}

/** Builds the diatonic chords (campo harmônico) of a 7-note scale. */
export function harmonize(
  rootPc: number,
  scaleId: string,
  size: 3 | 4
): DiatonicChord[] | null {
  const scale = buildScale(rootPc, scaleId)
  if (scale.notes.length !== 7) return null
  const ids = size === 3 ? TRIAD_IDS : TETRAD_IDS
  const stack = size === 3 ? [0, 2, 4] : [0, 2, 4, 6]
  return scale.notes.map((note, i) => {
    const rel = stack.map((k) => {
      const j = i + k
      const n = scale.notes[j % 7]
      return mod12(n.semitones - note.semitones)
    })
    const typeId =
      ids.find((id) =>
        sameSet(
          CHORD_BY_ID[id].tones.map(([s]) => s % 12),
          rel
        )
      ) ?? ids[0]
    const chord = buildChord(note.pc, typeId, note.spelled)
    const accidental = accidentalSymbol(note.semitones - MAJOR_REF[i])
    const funcs =
      scaleId === "major"
        ? MAJOR_FUNCTIONS
        : scaleId === "minor" || scaleId === "harmonic-minor"
          ? MINOR_FUNCTIONS
          : undefined
    return {
      index: i,
      numeral: accidental + ROMAN[i],
      chord,
      func: funcs?.[i],
    }
  })
}

/** "IIm7", "VII°", "I7M"... */
export function romanSymbol(dc: DiatonicChord, style: ChordStyle) {
  const type = dc.chord.type
  if (type.id === "dim") return `${dc.numeral}°`
  return dc.numeral + type.symbol[style]
}

export interface KeyOccurrence {
  scaleRootPc: number
  scaleId: string
  scaleRoot: Spelled
  dc: DiatonicChord
}

const KEY_SCALES = ["major", "minor", "harmonic-minor"]

/** Lists the keys in which a chord is diatonic, with its degree. */
export function whereChordAppears(rootPc: number, typeId: string): KeyOccurrence[] {
  const type = CHORD_BY_ID[typeId]
  if (!type) return []
  const size = TRIAD_IDS.includes(typeId) ? 3 : TETRAD_IDS.includes(typeId) ? 4 : 0
  if (!size) return []
  const out: KeyOccurrence[] = []
  for (const scaleId of KEY_SCALES) {
    for (let r = 0; r < 12; r++) {
      const chords = harmonize(r, scaleId, size as 3 | 4)
      if (!chords) continue
      for (const dc of chords) {
        if (dc.chord.rootPc === mod12(rootPc) && dc.chord.type.id === typeId) {
          // skip harmonic-minor degrees identical to the natural minor ones
          if (
            scaleId === "harmonic-minor" &&
            out.some(
              (o) =>
                o.scaleId === "minor" &&
                o.scaleRootPc === r &&
                o.dc.index === dc.index
            )
          )
            continue
          out.push({
            scaleRootPc: r,
            scaleId,
            scaleRoot: buildScale(r, scaleId).root,
            dc,
          })
        }
      }
    }
  }
  return out
}
