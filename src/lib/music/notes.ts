import { runtimeLocale } from "@/i18n/runtime"

export const LETTERS = ["C", "D", "E", "F", "G", "A", "B"] as const
export type Letter = (typeof LETTERS)[number]

const LETTER_PC: Record<Letter, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
}

const SOLFEGE: Record<Letter, string> = {
  C: "Dó",
  D: "Ré",
  E: "Mi",
  F: "Fá",
  G: "Sol",
  A: "Lá",
  B: "Si",
}

/** "letter" = C D E (cifra) · "solfege" = Dó Ré Mi */
export type Notation = "letter" | "solfege"

/** A note name: letter plus accidental (-2 = 𝄫, -1 = ♭, 0, 1 = ♯, 2 = 𝄪). */
export interface Spelled {
  letter: Letter
  acc: number
}

/** [semitones from root, degree number (1 = root, 3 = third, 9 = ninth...)] */
export type Tone = readonly [semitones: number, degree: number]

export const mod12 = (n: number) => ((n % 12) + 12) % 12

export function pcOf(s: Spelled) {
  return mod12(LETTER_PC[s.letter] + s.acc)
}

export function accidentalSymbol(acc: number) {
  switch (acc) {
    case -2:
      return "𝄫"
    case -1:
      return "♭"
    case 1:
      return "♯"
    case 2:
      return "𝄪"
    default:
      return acc > 0 ? "♯".repeat(acc) : "♭".repeat(-acc)
  }
}

const ACC_WORDS_PT: Record<number, string> = {
  [-2]: " dobrado bemol",
  [-1]: " bemol",
  0: "",
  1: " sustenido",
  2: " dobrado sustenido",
}

const ACC_WORDS_EN: Record<number, string> = {
  [-2]: " double flat",
  [-1]: " flat",
  0: "",
  1: " sharp",
  2: " double sharp",
}

const LETTER_WORDS_EN: Record<Letter, string> = {
  C: "C",
  D: "D",
  E: "E",
  F: "F",
  G: "G",
  A: "A",
  B: "B",
}

export function formatNote(s: Spelled, notation: Notation = "letter") {
  const base = notation === "solfege" ? SOLFEGE[s.letter] : s.letter
  return base + accidentalSymbol(s.acc)
}

/** Spoken name, e.g. "Fá sustenido" or "F sharp". */
export function noteWords(s: Spelled, locale?: "pt-BR" | "en") {
  const en = (locale ?? runtimeLocale()) === "en"
  if (en) return LETTER_WORDS_EN[s.letter] + (ACC_WORDS_EN[s.acc] ?? "")
  return SOLFEGE[s.letter] + (ACC_WORDS_PT[s.acc] ?? "")
}

/** Neutral spelling for a pitch class out of context (C♯ E♭ F♯ A♭ B♭). */
const NEUTRAL: Spelled[] = [
  { letter: "C", acc: 0 },
  { letter: "C", acc: 1 },
  { letter: "D", acc: 0 },
  { letter: "E", acc: -1 },
  { letter: "E", acc: 0 },
  { letter: "F", acc: 0 },
  { letter: "F", acc: 1 },
  { letter: "G", acc: 0 },
  { letter: "A", acc: -1 },
  { letter: "A", acc: 0 },
  { letter: "B", acc: -1 },
  { letter: "B", acc: 0 },
]

export function neutralSpelling(pc: number): Spelled {
  return NEUTRAL[mod12(pc)]
}

/** Every reasonable root spelling for a pitch class (natural, or ♯ and ♭). */
export function rootSpellings(pc: number): Spelled[] {
  const p = mod12(pc)
  const out: Spelled[] = []
  for (const letter of LETTERS) {
    const diff = mod12(p - LETTER_PC[letter])
    if (diff === 0) return [{ letter, acc: 0 }]
    if (diff === 1) out.push({ letter, acc: 1 })
    if (diff === 11) out.push({ letter, acc: -1 })
  }
  // drop odd roots like E♯, B♯, F♭, C♭ when there's an alternative
  return out.filter(
    (s) =>
      !(
        (s.letter === "E" && s.acc === 1) ||
        (s.letter === "B" && s.acc === 1) ||
        (s.letter === "F" && s.acc === -1) ||
        (s.letter === "C" && s.acc === -1)
      )
  )
}

/** Spell the note `semitones` above `root` that belongs to letter-degree `degree`. */
export function spellInterval(
  root: Spelled,
  semitones: number,
  degree: number
): Spelled {
  const letterIdx = (LETTERS.indexOf(root.letter) + degree - 1) % 7
  const letter = LETTERS[letterIdx]
  const target = mod12(pcOf(root) + semitones)
  const acc = mod12(target - LETTER_PC[letter] + 6) - 6 // -6..5
  return { letter, acc }
}

/** Picks the root spelling that yields the fewest accidentals for the given tones. */
export function bestRootSpelling(pc: number, tones: readonly Tone[]): Spelled {
  const options = rootSpellings(pc)
  if (options.length === 1) return options[0]
  let best = options[0]
  let bestScore = Infinity
  for (const root of options) {
    let score = 0
    for (const [semi, deg] of tones) {
      const a = Math.abs(spellInterval(root, semi, deg).acc)
      score += a >= 2 ? a * 3 : a
    }
    // tie-break: F♯ over G♭, flats elsewhere
    const tie =
      mod12(pc) === 6 ? (root.acc === 1 ? -0.1 : 0) : root.acc === -1 ? -0.1 : 0
    if (score + tie < bestScore) {
      bestScore = score + tie
      best = root
    }
  }
  return best
}

export function spellTones(root: Spelled, tones: readonly Tone[]): Spelled[] {
  return tones.map(([semi, deg]) => spellInterval(root, semi, deg))
}

// ---------- MIDI helpers ----------

export const BLACK_PCS = new Set([1, 3, 6, 8, 10])
export const isBlack = (midi: number) => BLACK_PCS.has(mod12(midi))
export const octaveOf = (midi: number) => Math.floor(midi / 12) - 1
export const midiFreq = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

export function midiLabel(
  midi: number,
  notation: Notation = "letter",
  spelled?: Spelled
) {
  const s = spelled ?? neutralSpelling(midi)
  // B♯ / C♭ cross octave boundaries
  let octave = octaveOf(midi)
  if (s.letter === "B" && s.acc > 0) octave -= 1
  if (s.letter === "C" && s.acc < 0) octave += 1
  return formatNote(s, notation) + octave
}

/** The 12 roots in the order they appear on the keyboard. */
export const ROOT_PCS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]

/** Label for a root picker button: "C", "C♯/D♭"... */
export function rootPickerLabel(pc: number, notation: Notation) {
  return rootSpellings(pc)
    .map((s) => formatNote(s, notation))
    .join("/")
}
