import { degreeLabel, intervalQualityName } from "./intervals"
import {
  bestRootSpelling,
  formatNote,
  mod12,
  noteWords,
  spellInterval,
  type Notation,
  type Spelled,
  type Tone,
} from "./notes"

export type ChordStyle = "br" | "intl"

export type ChordGroup = "Tríades" | "Tétrades" | "Suspensos" | "Com extensões"

export interface ChordType {
  id: string
  name: string
  symbol: { br: string; intl: string }
  group: ChordGroup
  tones: readonly Tone[]
  /** lower = simpler / more common. Used to rank chord detection. */
  rank: number
  description: string
}

const t = (...pairs: [number, number][]): readonly Tone[] => pairs

export const CHORD_TYPES: ChordType[] = [
  // ---------- Tríades ----------
  {
    id: "maj",
    name: "maior",
    symbol: { br: "", intl: "" },
    group: "Tríades",
    tones: t([0, 1], [4, 3], [7, 5]),
    rank: 1,
    description:
      "Tônica + 3ª maior + 5ª justa. Empilhe uma 3ª maior (4 semitons) e por cima uma 3ª menor (3 semitons). Som alegre e estável.",
  },
  {
    id: "min",
    name: "menor",
    symbol: { br: "m", intl: "m" },
    group: "Tríades",
    tones: t([0, 1], [3, 3], [7, 5]),
    rank: 1,
    description:
      "Tônica + 3ª menor + 5ª justa. Igual ao maior, mas com a 3ª um semitom abaixo. Som triste/introspectivo.",
  },
  {
    id: "dim",
    name: "diminuto",
    symbol: { br: "dim", intl: "dim" },
    group: "Tríades",
    tones: t([0, 1], [3, 3], [6, 5]),
    rank: 2,
    description:
      "Duas 3ªs menores empilhadas: 3ª menor + 5ª diminuta. Tenso e instável — é o acorde do VII grau da escala maior.",
  },
  {
    id: "aug",
    name: "aumentado",
    symbol: { br: "+", intl: "+" },
    group: "Tríades",
    tones: t([0, 1], [4, 3], [8, 5]),
    rank: 3,
    description:
      "Duas 3ªs maiores empilhadas: 3ª maior + 5ª aumentada. Simétrico (divide a oitava em 3 partes iguais), som de suspense.",
  },
  {
    id: "5",
    name: "power chord (quinta)",
    symbol: { br: "5", intl: "5" },
    group: "Tríades",
    tones: t([0, 1], [7, 5]),
    rank: 2,
    description:
      "Só tônica e 5ª, sem 3ª — não é nem maior nem menor. Muito usado no rock.",
  },
  // ---------- Suspensos ----------
  {
    id: "sus2",
    name: "suspenso com 2ª",
    symbol: { br: "sus2", intl: "sus2" },
    group: "Suspensos",
    tones: t([0, 1], [2, 2], [7, 5]),
    rank: 3,
    description:
      "A 3ª é trocada pela 2ª maior. Som aberto, \"no ar\", sem definir maior ou menor.",
  },
  {
    id: "sus4",
    name: "suspenso com 4ª",
    symbol: { br: "sus4", intl: "sus4" },
    group: "Suspensos",
    tones: t([0, 1], [5, 4], [7, 5]),
    rank: 3,
    description:
      "A 3ª é trocada pela 4ª justa. Cria uma tensão que costuma resolver no acorde maior (Csus4 → C).",
  },
  {
    id: "7sus4",
    name: "dominante suspenso",
    symbol: { br: "7sus4", intl: "7sus4" },
    group: "Suspensos",
    tones: t([0, 1], [5, 4], [7, 5], [10, 7]),
    rank: 3,
    description:
      "Sus4 com 7ª menor. Dominante \"suave\", muito usado em gospel, pop e jazz.",
  },
  // ---------- Tétrades ----------
  {
    id: "maj7",
    name: "maior com sétima maior",
    symbol: { br: "7M", intl: "maj7" },
    group: "Tétrades",
    tones: t([0, 1], [4, 3], [7, 5], [11, 7]),
    rank: 2,
    description:
      "Tríade maior + 7ª maior (um semitom abaixo da oitava). Som sofisticado, bossa nova e jazz. É o I e o IV do campo harmônico maior.",
  },
  {
    id: "7",
    name: "com sétima (dominante)",
    symbol: { br: "7", intl: "7" },
    group: "Tétrades",
    tones: t([0, 1], [4, 3], [7, 5], [10, 7]),
    rank: 2,
    description:
      "Tríade maior + 7ª menor. O trítono entre a 3ª e a 7ª pede resolução — é o V7 que leva à tônica (G7 → C).",
  },
  {
    id: "m7",
    name: "menor com sétima",
    symbol: { br: "m7", intl: "m7" },
    group: "Tétrades",
    tones: t([0, 1], [3, 3], [7, 5], [10, 7]),
    rank: 2,
    description:
      "Tríade menor + 7ª menor. Suave, muito comum: é o IIm7, IIIm7 e VIm7 do campo harmônico maior.",
  },
  {
    id: "m7b5",
    name: "meio-diminuto",
    symbol: { br: "m7(♭5)", intl: "m7♭5" },
    group: "Tétrades",
    tones: t([0, 1], [3, 3], [6, 5], [10, 7]),
    rank: 3,
    description:
      "Tríade diminuta + 7ª menor (também escrito ø). É o VII grau do campo maior e o II das tonalidades menores.",
  },
  {
    id: "dim7",
    name: "diminuto (tétrade)",
    symbol: { br: "°", intl: "dim7" },
    group: "Tétrades",
    tones: t([0, 1], [3, 3], [6, 5], [9, 7]),
    rank: 3,
    description:
      "Três 3ªs menores empilhadas (7ª diminuta, que soa como uma 6ª maior). Simétrico: só existem 3 acordes diminutos diferentes.",
  },
  {
    id: "mMaj7",
    name: "menor com sétima maior",
    symbol: { br: "m7M", intl: "m(maj7)" },
    group: "Tétrades",
    tones: t([0, 1], [3, 3], [7, 5], [11, 7]),
    rank: 4,
    description:
      "Tríade menor + 7ª maior. Som misterioso, de filme noir. I grau da menor harmônica e melódica.",
  },
  {
    id: "6",
    name: "maior com sexta",
    symbol: { br: "6", intl: "6" },
    group: "Tétrades",
    tones: t([0, 1], [4, 3], [7, 5], [9, 6]),
    rank: 3,
    description:
      "Tríade maior + 6ª maior. Alternativa ao 7M para a tônica, muito usado em bossa e swing. Tem as mesmas notas de Am7/C.",
  },
  {
    id: "m6",
    name: "menor com sexta",
    symbol: { br: "m6", intl: "m6" },
    group: "Tétrades",
    tones: t([0, 1], [3, 3], [7, 5], [9, 6]),
    rank: 3,
    description: "Tríade menor + 6ª maior. Sabor de tango e jazz (som \"dórico\").",
  },
  {
    id: "7#5",
    name: "dominante com 5ª aumentada",
    symbol: { br: "7(♯5)", intl: "7♯5" },
    group: "Tétrades",
    tones: t([0, 1], [4, 3], [8, 5], [10, 7]),
    rank: 4,
    description:
      "Acorde aumentado + 7ª menor. Dominante com tensão extra que puxa forte para a tônica.",
  },
  {
    id: "maj7#5",
    name: "maior com 7ª maior e 5ª aumentada",
    symbol: { br: "7M(♯5)", intl: "maj7♯5" },
    group: "Tétrades",
    tones: t([0, 1], [4, 3], [8, 5], [11, 7]),
    rank: 5,
    description: "Aumentado + 7ª maior. III grau da menor harmônica.",
  },
  // ---------- Extensões ----------
  {
    id: "add9",
    name: "maior com nona adicionada",
    symbol: { br: "(9)", intl: "add9" },
    group: "Com extensões",
    tones: t([0, 1], [4, 3], [7, 5], [14, 9]),
    rank: 4,
    description:
      "Tríade maior + 9ª (a 2ª uma oitava acima), sem 7ª. Muito usado em pop e worship.",
  },
  {
    id: "madd9",
    name: "menor com nona adicionada",
    symbol: { br: "m(9)", intl: "madd9" },
    group: "Com extensões",
    tones: t([0, 1], [3, 3], [7, 5], [14, 9]),
    rank: 4,
    description: "Tríade menor + 9ª. Melancólico e moderno.",
  },
  {
    id: "6/9",
    name: "maior com sexta e nona",
    symbol: { br: "6(9)", intl: "6/9" },
    group: "Com extensões",
    tones: t([0, 1], [4, 3], [7, 5], [9, 6], [14, 9]),
    rank: 4,
    description:
      "Maior + 6ª + 9ª. Acorde de tônica clássico da bossa nova — soa como uma pentatônica maior empilhada.",
  },
  {
    id: "9",
    name: "dominante com nona",
    symbol: { br: "7(9)", intl: "9" },
    group: "Com extensões",
    tones: t([0, 1], [4, 3], [7, 5], [10, 7], [14, 9]),
    rank: 4,
    description: "Dominante 7 + 9ª maior. Funk, soul, blues.",
  },
  {
    id: "maj9",
    name: "maior com 7ª maior e nona",
    symbol: { br: "7M(9)", intl: "maj9" },
    group: "Com extensões",
    tones: t([0, 1], [4, 3], [7, 5], [11, 7], [14, 9]),
    rank: 4,
    description: "7M + 9ª. Tônica rica, típica de MPB, neo-soul e jazz.",
  },
  {
    id: "m9",
    name: "menor com sétima e nona",
    symbol: { br: "m7(9)", intl: "m9" },
    group: "Com extensões",
    tones: t([0, 1], [3, 3], [7, 5], [10, 7], [14, 9]),
    rank: 4,
    description: "m7 + 9ª. Muito usado como IIm7(9) e em neo-soul.",
  },
  {
    id: "7b9",
    name: "dominante com nona menor",
    symbol: { br: "7(♭9)", intl: "7♭9" },
    group: "Com extensões",
    tones: t([0, 1], [4, 3], [7, 5], [10, 7], [13, 9]),
    rank: 5,
    description:
      "Dominante 7 + 9ª menor. Bem tenso; típico V7 de tonalidade menor (E7(♭9) → Am).",
  },
  {
    id: "7#9",
    name: "dominante com nona aumentada",
    symbol: { br: "7(♯9)", intl: "7♯9" },
    group: "Com extensões",
    tones: t([0, 1], [4, 3], [7, 5], [10, 7], [15, 9]),
    rank: 5,
    description:
      "Dominante 7 + 9ª aumentada (soa como uma 3ª menor junto da maior). O famoso \"acorde do Hendrix\".",
  },
  {
    id: "13",
    name: "dominante com décima terceira",
    symbol: { br: "7(13)", intl: "13" },
    group: "Com extensões",
    tones: t([0, 1], [4, 3], [7, 5], [10, 7], [21, 13]),
    rank: 5,
    description:
      "Dominante 7 + 13ª (a 6ª uma oitava acima). Na prática a 5ª costuma ser omitida.",
  },
  {
    id: "m11",
    name: "menor com décima primeira",
    symbol: { br: "m7(11)", intl: "m11" },
    group: "Com extensões",
    tones: t([0, 1], [3, 3], [7, 5], [10, 7], [17, 11]),
    rank: 5,
    description: "m7 + 11ª (a 4ª uma oitava acima). Som aberto, quartal.",
  },
  {
    id: "maj7#11",
    name: "maior com 7ª maior e 11ª aumentada",
    symbol: { br: "7M(♯11)", intl: "maj7♯11" },
    group: "Com extensões",
    tones: t([0, 1], [4, 3], [7, 5], [11, 7], [18, 11]),
    rank: 5,
    description: "7M + ♯11. O som do modo lídio.",
  },
]

export const CHORD_BY_ID = Object.fromEntries(
  CHORD_TYPES.map((c) => [c.id, c])
) as Record<string, ChordType>

export const CHORD_GROUPS: ChordGroup[] = [
  "Tríades",
  "Tétrades",
  "Suspensos",
  "Com extensões",
]

export function chordSuffix(type: ChordType, style: ChordStyle) {
  return type.symbol[style]
}

export interface ChordTone {
  spelled: Spelled
  semitones: number
  degree: number
  pc: number
  label: string
  intervalName: string
}

export interface BuiltChord {
  type: ChordType
  rootPc: number
  root: Spelled
  tones: ChordTone[]
  pcs: number[]
}

export function buildChord(
  rootPc: number,
  typeId: string,
  root?: Spelled
): BuiltChord {
  const type = CHORD_BY_ID[typeId] ?? CHORD_TYPES[0]
  const r = root ?? bestRootSpelling(rootPc, type.tones)
  const tones = type.tones.map(([semi, deg]) => ({
    spelled: spellInterval(r, semi, deg),
    semitones: semi,
    degree: deg,
    pc: mod12(rootPc + semi),
    label: degreeLabel(semi, deg),
    intervalName: intervalQualityName(semi, deg),
  }))
  return {
    type,
    rootPc: mod12(rootPc),
    root: r,
    tones,
    pcs: tones.map((x) => x.pc),
  }
}

export function chordSymbol(
  chord: { root: Spelled; type: ChordType },
  style: ChordStyle,
  notation: Notation = "letter",
  bass?: Spelled | null
) {
  const base = formatNote(chord.root, notation) + chord.type.symbol[style]
  if (bass && !(bass.letter === chord.root.letter && bass.acc === chord.root.acc)) {
    return `${base}/${formatNote(bass, notation)}`
  }
  return base
}

/** "Ré menor com sétima" */
export function chordWords(chord: { root: Spelled; type: ChordType }) {
  return `${noteWords(chord.root)} ${chord.type.name}`
}

export const INVERSION_NAMES = [
  "Estado fundamental",
  "1ª inversão",
  "2ª inversão",
  "3ª inversão",
  "4ª inversão",
]

export function inversionNameForDegree(degree: number) {
  if (degree === 1) return INVERSION_NAMES[0]
  if (degree === 3) return INVERSION_NAMES[1]
  if (degree === 5) return INVERSION_NAMES[2]
  if (degree === 7) return INVERSION_NAMES[3]
  return `Baixo na ${degree}ª`
}

/** Chord tones up to the 7th, ordered by degree (1, 3, 5, 7). Inversions rotate these. */
function coreTones(chord: BuiltChord) {
  return chord.tones
    .filter((x) => x.degree <= 7)
    .sort((a, b) => a.degree - b.degree || a.semitones - b.semitones)
}

/** Number of distinct inversions (one per core chord tone, max 4). */
export function inversionCount(type: ChordType) {
  return Math.min(type.tones.filter(([, d]) => d <= 7).length, 4)
}

/** The chord tone that sits in the bass for a given inversion. */
export function bassToneForInversion(chord: BuiltChord, inversion: number) {
  const core = coreTones(chord)
  return core[((inversion % core.length) + core.length) % core.length]
}

/**
 * Close voicing for an inversion, as MIDI notes near `baseMidi`.
 * inversion 0 = root position, 1 = third in the bass, etc. Extensions go on top.
 */
export function voicing(chord: BuiltChord, inversion = 0, baseMidi = 60) {
  const core = coreTones(chord)
  const ext = chord.tones.filter((x) => x.degree > 7)
  const n = core.length
  const inv = ((inversion % n) + n) % n
  const rotated = [...core.slice(inv), ...core.slice(0, inv), ...ext]
  const rootMidi = baseMidi - (baseMidi % 12) + chord.rootPc
  const out: number[] = []
  let prev = -Infinity
  for (const tone of rotated) {
    let m = rootMidi + (tone.semitones % 12)
    while (m <= prev) m += 12
    out.push(m)
    prev = m
  }
  // keep the bass roughly around baseMidi (between a 4th below and a 5th above)
  while (out[0] - baseMidi > 6) out.forEach((_, i) => (out[i] -= 12))
  while (baseMidi - out[0] > 5) out.forEach((_, i) => (out[i] += 12))
  return out
}
