import { accidentalSymbol } from "./notes"

const MAJOR_REF = [0, 2, 4, 5, 7, 9, 11]
const PERFECT_CLASS = new Set([1, 4, 5]) // (degree-1)%7+1 in this set → justa

function refSemitones(degree: number) {
  const idx = (degree - 1) % 7
  const oct = Math.floor((degree - 1) / 7)
  return MAJOR_REF[idx] + 12 * oct
}

/** Degree label relative to the major scale: "1", "♭3", "♯5", "𝄫7", "9"... */
export function degreeLabel(semitones: number, degree: number) {
  if (degree === 1) return "1"
  const diff = semitones - refSemitones(degree)
  return accidentalSymbol(diff) + degree
}

/** Interval quality name in Portuguese: "3ª menor", "5ª justa", "7ª diminuta"... */
export function intervalQualityName(semitones: number, degree: number) {
  if (degree === 1) return "Tônica"
  const diff = semitones - refSemitones(degree)
  const simple = ((degree - 1) % 7) + 1
  let q: string
  if (PERFECT_CLASS.has(simple)) {
    q =
      diff === 0
        ? "justa"
        : diff === -1
          ? "diminuta"
          : diff === 1
            ? "aumentada"
            : diff < 0
              ? "mais que diminuta"
              : "mais que aumentada"
  } else {
    q =
      diff === 0
        ? "maior"
        : diff === -1
          ? "menor"
          : diff === -2
            ? "diminuta"
            : diff === 1
              ? "aumentada"
              : "alterada"
  }
  return `${degree}ª ${q}`
}

const SIMPLE_NAMES = [
  "Uníssono",
  "2ª menor",
  "2ª maior",
  "3ª menor",
  "3ª maior",
  "4ª justa",
  "Trítono",
  "5ª justa",
  "6ª menor",
  "6ª maior",
  "7ª menor",
  "7ª maior",
]

const COMPOUND_NAMES: Record<number, string> = {
  12: "Oitava",
  13: "9ª menor",
  14: "9ª maior",
  15: "10ª menor",
  16: "10ª maior",
  17: "11ª justa",
  18: "11ª aumentada",
  19: "12ª justa",
  20: "13ª menor",
  21: "13ª maior",
  22: "14ª menor",
  23: "14ª maior",
  24: "Duas oitavas",
}

/** Name of an interval measured in semitones (for 2-note dyads). */
export function intervalName(semitones: number) {
  const s = Math.abs(semitones)
  if (s < 12) return SIMPLE_NAMES[s]
  if (COMPOUND_NAMES[s]) return COMPOUND_NAMES[s]
  return `${SIMPLE_NAMES[s % 12]} (+${Math.floor(s / 12)} oitavas)`
}

export function semitonesLabel(s: number) {
  if (s === 1) return "1 semitom"
  if (s % 2 === 0) {
    const t = s / 2
    return t === 1 ? "1 tom" : `${t} tons`
  }
  return `${Math.floor(s / 2)} tom${Math.floor(s / 2) > 1 ? "s" : ""} e meio`
}

/** Step symbol used in scale formulas (T = tom, S = semitom). */
export function stepSymbol(semitones: number) {
  switch (semitones) {
    case 1:
      return "S"
    case 2:
      return "T"
    case 3:
      return "T½"
    case 4:
      return "2T"
    default:
      return `${semitones}s`
  }
}
