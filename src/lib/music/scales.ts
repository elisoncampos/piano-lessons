import { degreeLabel, stepSymbol } from "./intervals"
import {
  bestRootSpelling,
  mod12,
  spellInterval,
  type Spelled,
  type Tone,
} from "./notes"

export type ScaleGroup = "Principais" | "Modos gregos" | "Pentatônicas e blues"

export interface ScaleType {
  id: string
  name: string
  /** used after the root name: "Ré maior", "Lá menor natural" */
  suffix: string
  group: ScaleGroup
  tones: readonly Tone[]
  description: string
  usage: string
}

const t = (...pairs: [number, number][]): readonly Tone[] => pairs

export const SCALE_TYPES: ScaleType[] = [
  {
    id: "major",
    name: "Maior (jônio)",
    suffix: "maior",
    group: "Principais",
    tones: t([0, 1], [2, 2], [4, 3], [5, 4], [7, 5], [9, 6], [11, 7]),
    description:
      "A escala mais importante da música ocidental. Som alegre, aberto e estável. Quase toda a teoria (graus, intervalos, cifras) é descrita em relação a ela.",
    usage:
      "Base do campo harmônico maior. Decore o padrão T T S T T T S: ele vale para qualquer tônica.",
  },
  {
    id: "minor",
    name: "Menor natural (eólio)",
    suffix: "menor natural",
    group: "Principais",
    tones: t([0, 1], [2, 2], [3, 3], [5, 4], [7, 5], [8, 6], [10, 7]),
    description:
      "A relativa menor da escala maior: mesmas notas, começando do 6º grau (Lá menor = Dó maior começando em Lá). Som melancólico.",
    usage:
      "Baladas, pop, rock. Compare com a maior: muda a 3ª, a 6ª e a 7ª (♭3, ♭6, ♭7).",
  },
  {
    id: "harmonic-minor",
    name: "Menor harmônica",
    suffix: "menor harmônica",
    group: "Principais",
    tones: t([0, 1], [2, 2], [3, 3], [5, 4], [7, 5], [8, 6], [11, 7]),
    description:
      "Menor natural com a 7ª elevada. Essa 7ª maior vira uma sensível que \"puxa\" para a tônica e transforma o V em acorde maior (V7).",
    usage:
      "Repare no salto de 1 tom e meio entre ♭6 e 7 — é o que dá o sabor \"clássico/árabe\". Use sobre o V7 de tonalidades menores.",
  },
  {
    id: "melodic-minor",
    name: "Menor melódica",
    suffix: "menor melódica",
    group: "Principais",
    tones: t([0, 1], [2, 2], [3, 3], [5, 4], [7, 5], [9, 6], [11, 7]),
    description:
      "Menor com 6ª e 7ª maiores. Na música clássica é a forma ascendente (descendo, volta à natural); no jazz é usada igual nos dois sentidos.",
    usage:
      "É uma escala maior com a 3ª abaixada. Fonte de muitos acordes do jazz (m7M, 7(♯11), 7alt).",
  },
  {
    id: "dorian",
    name: "Dórico",
    suffix: "dórico",
    group: "Modos gregos",
    tones: t([0, 1], [2, 2], [3, 3], [5, 4], [7, 5], [9, 6], [10, 7]),
    description:
      "Modo menor com 6ª maior. Mais \"brilhante\" que a menor natural. É o 2º modo da escala maior (Ré dórico = notas de Dó maior a partir de Ré).",
    usage: "Soa ótimo sobre acordes m7 em funk, soul, jazz e rock.",
  },
  {
    id: "phrygian",
    name: "Frígio",
    suffix: "frígio",
    group: "Modos gregos",
    tones: t([0, 1], [1, 2], [3, 3], [5, 4], [7, 5], [8, 6], [10, 7]),
    description:
      "Modo menor com 2ª menor. Som sombrio, espanhol/flamenco. 3º modo da escala maior.",
    usage: "Flamenco, metal, trilhas tensas. A ♭2 é a nota característica.",
  },
  {
    id: "lydian",
    name: "Lídio",
    suffix: "lídio",
    group: "Modos gregos",
    tones: t([0, 1], [2, 2], [4, 3], [6, 4], [7, 5], [9, 6], [11, 7]),
    description:
      "Modo maior com 4ª aumentada. Som sonhador, \"flutuante\". 4º modo da escala maior.",
    usage: "Trilhas de cinema e jazz, sobre acordes 7M(♯11).",
  },
  {
    id: "mixolydian",
    name: "Mixolídio",
    suffix: "mixolídio",
    group: "Modos gregos",
    tones: t([0, 1], [2, 2], [4, 3], [5, 4], [7, 5], [9, 6], [10, 7]),
    description:
      "Modo maior com 7ª menor. É o som do acorde dominante (7). 5º modo da escala maior.",
    usage:
      "Blues, rock e muito forró/baião — o nordeste adora a ♭7 sobre acorde maior.",
  },
  {
    id: "locrian",
    name: "Lócrio",
    suffix: "lócrio",
    group: "Modos gregos",
    tones: t([0, 1], [1, 2], [3, 3], [5, 4], [6, 5], [8, 6], [10, 7]),
    description:
      "Modo com 2ª menor e 5ª diminuta. Instável, raramente usado como tonalidade. 7º modo da escala maior.",
    usage: "Usado sobre o acorde meio-diminuto m7(♭5).",
  },
  {
    id: "major-pentatonic",
    name: "Pentatônica maior",
    suffix: "pentatônica maior",
    group: "Pentatônicas e blues",
    tones: t([0, 1], [2, 2], [4, 3], [7, 5], [9, 6]),
    description:
      "Escala maior sem a 4ª e a 7ª — só 5 notas e nenhum semitom. Por isso quase nunca soa \"errada\".",
    usage: "Perfeita para começar a improvisar sobre acordes maiores, country, pop.",
  },
  {
    id: "minor-pentatonic",
    name: "Pentatônica menor",
    suffix: "pentatônica menor",
    group: "Pentatônicas e blues",
    tones: t([0, 1], [3, 3], [5, 4], [7, 5], [10, 7]),
    description:
      "A escala do rock e do blues: 1 ♭3 4 5 ♭7. Tem as mesmas notas da pentatônica maior da relativa (Lá pent. menor = Dó pent. maior).",
    usage: "Improviso em rock, blues, soul. Funciona até sobre acordes maiores com 7.",
  },
  {
    id: "blues",
    name: "Blues",
    suffix: "blues",
    group: "Pentatônicas e blues",
    tones: t([0, 1], [3, 3], [5, 4], [6, 5], [7, 5], [10, 7]),
    description:
      "Pentatônica menor com a ♭5, a \"blue note\". Essa nota de passagem cria a tensão característica do blues.",
    usage: "Use a ♭5 de passagem entre a 4ª e a 5ª, sem parar nela.",
  },
]

export const SCALE_BY_ID = Object.fromEntries(
  SCALE_TYPES.map((s) => [s.id, s])
) as Record<string, ScaleType>

export const SCALE_GROUPS: ScaleGroup[] = [
  "Principais",
  "Modos gregos",
  "Pentatônicas e blues",
]

export interface ScaleNote {
  spelled: Spelled
  semitones: number
  degree: number
  pc: number
  /** "1", "♭3", "♯4"... */
  label: string
}

export interface BuiltScale {
  type: ScaleType
  rootPc: number
  root: Spelled
  notes: ScaleNote[]
  pcs: number[]
  /** semitone steps between consecutive notes, including back to the octave */
  steps: number[]
  stepSymbols: string[]
}

export function buildScale(rootPc: number, typeId: string): BuiltScale {
  const type = SCALE_BY_ID[typeId] ?? SCALE_TYPES[0]
  const root = bestRootSpelling(rootPc, type.tones)
  const notes = type.tones.map(([semi, deg]) => ({
    spelled: spellInterval(root, semi, deg),
    semitones: semi,
    degree: deg,
    pc: mod12(rootPc + semi),
    label: degreeLabel(semi, deg),
  }))
  const semis = [...type.tones.map(([s]) => s), 12]
  const steps = semis.slice(1).map((s, i) => s - semis[i])
  return {
    type,
    rootPc: mod12(rootPc),
    root,
    notes,
    pcs: notes.map((n) => n.pc),
    steps,
    stepSymbols: steps.map(stepSymbol),
  }
}

export type ScaleDirection = "up" | "down" | "updown"

/** Semitone offsets from the starting root for a practice run. */
export function scaleRun(
  type: ScaleType,
  direction: ScaleDirection,
  octaves = 1
): number[] {
  const up: number[] = []
  for (let o = 0; o < octaves; o++) {
    for (const [semi] of type.tones) up.push(semi + 12 * o)
  }
  up.push(12 * octaves)
  if (direction === "up") return up
  const top = 12 * octaves
  const down = [...up].reverse().map((s) => s - top)
  if (direction === "down") return down
  return [...up, ...up.slice(0, -1).reverse()]
}
