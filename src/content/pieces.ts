import { piece, type Piece } from "@/lib/music/melody"

/**
 * Melodies used by the lessons and the "Músicas" page.
 * Only public-domain tunes and pieces written for this app: game songs come from
 * MIDI files instead (the midi/ folder, see library.ts, or an import).
 *
 * Notation (see parseLine): E4/3:2 = E4, finger 3, two beats · C3+E3+G3/531 = chord · r = rest.
 */

// ------------------------------------------------------------------ exercises

export const RITMO = piece({
  id: "ritmo",
  title: "Notas longas e curtas",
  bpm: 84,
  meter: 4,
  right: "C4/1:2 E4/3:2 | G4/5:4 | G4/5 F4/4 E4/3 D4/2 | C4/1:4",
})

export const BAIXO = piece({
  id: "baixo",
  title: "Notas graves",
  bpm: 76,
  meter: 4,
  left: "C3/5:4 | F3/2:4 | G3/1:4 | C3/5:4",
})

export const ACORDES_ESQUERDA = piece({
  id: "acordes-esquerda",
  title: "Dó, Fá e Sol na mão esquerda",
  bpm: 72,
  meter: 4,
  left: "C3+E3+G3/531:4 | C3+F3+A3/521:4 | B2+F3+G3/521:4 | C3+E3+G3/531:4",
})

// ------------------------------------------------------------------ songs

export const ODE = piece({
  id: "ode",
  title: "Ode to Joy",
  credit: "Beethoven · domínio público",
  about: "A primeira música de quase todo pianista. Só cinco notas, uma para cada dedo.",
  bpm: 100,
  meter: 4,
  right:
    "E4/3 E4/3 F4/4 G4/5 | G4/5 F4/4 E4/3 D4/2 | C4/1 C4/1 D4/2 E4/3 | E4/3:1.5 D4/2:0.5 D4/2:2 | " +
    "E4/3 E4/3 F4/4 G4/5 | G4/5 F4/4 E4/3 D4/2 | C4/1 C4/1 D4/2 E4/3 | D4/2:1.5 C4/1:0.5 C4/1:2",
  left: "C3/5:4 | G3/1:4 | C3/5:4 | G3/1:4 | C3/5:4 | G3/1:4 | C3/5:4 | G3/1:2 C3/5:2",
})

export const ODE_INICIO = piece({
  ...ODE,
  id: "ode-inicio",
  title: "Ode to Joy (começo)",
  right: "E4/3 E4/3 F4/4 G4/5 | G4/5 F4/4 E4/3 D4/2 | C4/1 C4/1 D4/2 E4/3 | E4/3:1.5 D4/2:0.5 D4/2:2",
})

export const NINAR = piece({
  id: "ninar",
  title: "Canção de ninar",
  credit: "Composição original do app",
  about: "Lenta e contada em 3, como as canções de ninar dos jogos de aventura.",
  bpm: 84,
  meter: 3,
  right: "E4/3:2 G4/5 | F4/4:2 D4/2 | E4/3:2 C4/1 | D4/2:3 | E4/3:2 G4/5 | F4/4:2 E4/3 | D4/2 E4/3 D4/2 | C4/1:3",
  left: "C3/5:3 | G3/1:3 | C3/5:3 | G3/1:3 | C3/5:3 | F3/2:3 | G3/1:3 | C3/5:3",
})

export const ESTRELINHA = piece({
  id: "estrelinha",
  title: "Twinkle, Twinkle, Little Star",
  credit: "Canção folclórica · domínio público",
  about: "Você já conhece. Aqui a mão abre para alcançar uma nota a mais.",
  bpm: 100,
  meter: 4,
  right:
    "C4/1 C4/1 G4/4 G4/4 | A4/5 A4/5 G4/4:2 | F4/4 F4/4 E4/3 E4/3 | D4/2 D4/2 C4/1:2 | " +
    "G4/5 G4/5 F4/4 F4/4 | E4/3 E4/3 D4/2:2 | G4/5 G4/5 F4/4 F4/4 | E4/3 E4/3 D4/2:2 | " +
    "C4/1 C4/1 G4/4 G4/4 | A4/5 A4/5 G4/4:2 | F4/4 F4/4 E4/3 E4/3 | D4/2 D4/2 C4/1:2",
  left:
    "C3/5:4 | F3/2:2 C3/5:2 | F3/2:2 C3/5:2 | G3/1:2 C3/5:2 | " +
    "C3/5:2 G3/1:2 | C3/5:2 G3/1:2 | C3/5:2 G3/1:2 | C3/5:2 G3/1:2 | " +
    "C3/5:4 | F3/2:2 C3/5:2 | F3/2:2 C3/5:2 | G3/1:2 C3/5:2",
})

export const ESTRELINHA_INICIO = piece({
  ...ESTRELINHA,
  id: "estrelinha-inicio",
  title: "Twinkle, Twinkle, Little Star (começo)",
  right: "C4/1 C4/1 G4/4 G4/4 | A4/5 A4/5 G4/4:2 | F4/4 F4/4 E4/3 E4/3 | D4/2 D4/2 C4/1:2",
})

export const VILA = piece({
  id: "vila",
  title: "Tema da vila",
  credit: "Composição original do app",
  about: "Clima de cidade tranquila de RPG, com acordes na mão esquerda.",
  bpm: 104,
  meter: 4,
  right:
    "C4/1 E4/3 G4/5:2 | F4/4 E4/3 D4/2:2 | E4/3 G4/5 E4/3 C4/1 | D4/2:4 | " +
    "F4/4:2 E4/3 D4/2 | E4/3 E4/3 D4/2 C4/1 | D4/2 E4/3 F4/4 D4/2 | C4/1:4",
  left:
    "C3+E3+G3/531:4 | B2+F3+G3/521:4 | C3+E3+G3/531:4 | B2+F3+G3/521:4 | " +
    "C3+F3+A3/521:4 | C3+E3+G3/531:4 | B2+F3+G3/521:4 | C3+E3+G3/531:4",
})

const ARPEJOS =
  "C4/1:0.5 E4/2:0.5 G4/3:0.5 C5/5:0.5 G4/3:0.5 E4/2:0.5 | A3/1:0.5 C4/2:0.5 E4/3:0.5 A4/5:0.5 E4/3:0.5 C4/2:0.5 | " +
  "F3/1:0.5 A3/2:0.5 C4/3:0.5 F4/5:0.5 C4/3:0.5 A3/2:0.5 | G3/1:0.5 B3/2:0.5 D4/3:0.5 G4/5:0.5 D4/3:0.5 B3/2:0.5"

export const PRELUDIO = piece({
  id: "preludio",
  title: "Prelúdio em arpejos",
  credit: "Composição original do app",
  about: "Acordes tocados uma nota de cada vez, subindo e descendo, como uma harpa.",
  bpm: 72,
  meter: 3,
  right: `${ARPEJOS} | ${ARPEJOS} | C4+E4+G4+C5/1235:3`,
  left: "C3/5:3 | A2/5:3 | F2/5:3 | G2/5:3 | C3/5:3 | A2/5:3 | F2/5:3 | G2/5:3 | C3/5:3",
})

export const PRELUDIO_INICIO = piece({ ...PRELUDIO, id: "preludio-inicio", right: ARPEJOS, left: undefined })

export const FANFARRA = piece({
  id: "fanfarra",
  title: "Fanfarra do herói",
  credit: "Composição original do app",
  about: "Abertura de aventura: notas firmes, saltos e ritmo de marcha.",
  bpm: 112,
  meter: 4,
  right:
    "C4/1:1.5 C4/1:0.5 G4/5:2 | E4/3:1.5 F4/4:0.5 G4/5 E4/3 | D4/2:1.5 D4/2:0.5 G4/5 F4/4 | F4/4 E4/3 D4/2:2 | " +
    "C4/1:1.5 C4/1:0.5 G4/5:2 | F4/4:1.5 E4/3:0.5 F4/4 G4/5 | G4/5 F4/4:1/3 E4/3:1/3 D4/2:1/3 E4/3 D4/2 | C4/1:4",
  left:
    "C3+E3+G3/531:4 | C3+E3+G3/531:4 | B2+F3+G3/521:4 | B2+F3+G3/521:4 | " +
    "C3+E3+G3/531:4 | C3+F3+A3/521:4 | B2+F3+G3/521:4 | C3+E3+G3/531:4",
})

const KORO_A =
  "E4/5 B3/2:0.5 C4/3:0.5 D4/4 C4/3:0.5 B3/2:0.5 | A3/1 A3/1:0.5 C4/3:0.5 E4/5 D4/4:0.5 C4/3:0.5 | " +
  "B3/2:1.5 C4/3:0.5 D4/4 E4/5 | C4/3 A3/1 A3/1:2"
const KORO_B =
  "D4/1:1.5 F4/3:0.5 A4/5 G4/4:0.5 F4/3:0.5 | E4/2:1.5 C4/1:0.5 E4/3 D4/2:0.5 C4/1:0.5 | " +
  "B3/2 B3/2:0.5 C4/3:0.5 D4/4 E4/5 | C4/3 A3/1 A3/1:2"

export const KOROBEINIKI = piece({
  id: "korobeiniki",
  title: "Korobeiniki",
  credit: "Canção folclórica russa · domínio público",
  about: "Tom menor e ritmo animado. É a melodia que ficou famosa no Tetris.",
  bpm: 120,
  meter: 4,
  right: `${KORO_A} | ${KORO_B}`,
  left: "E3/1:4 | A2/5:4 | E3/1:4 | A2/5:4 | D3/2:4 | C3/3:4 | E3/1:4 | A2/5:4",
})

export const KOROBEINIKI_INICIO = piece({ ...KOROBEINIKI, id: "korobeiniki-inicio", right: KORO_A, left: undefined })

// ------------------------------------------------------------------ the forest (Lydian: F with B natural)

export const FLORESTA_COMPARA = piece({
  id: "floresta-compara",
  title: "Si bemol e Si",
  bpm: 88,
  meter: 4,
  right: "F4/1 A4/2 Bb4/3 A4/2 | F4/1:4 | F4/1 A4/2 B4/3 A4/2 | F4/1:4",
})

export const FLORESTA_TRES = piece({
  id: "floresta-tres",
  title: "Fá, Lá, Si",
  bpm: 88,
  meter: 4,
  right: "F4/1 A4/2 B4/3:2 | B4/3 A4/2 F4/1:2 | F4/1 A4/2 B4/3 A4/2 | F4/1:4",
})

/** The six notes the ocarina plays in the game: a fragment, quoted to teach the motif. */
export const OCARINA = piece({
  id: "ocarina",
  title: "Saria's Song (trecho)",
  credit: "Koji Kondo · The Legend of Zelda: Ocarina of Time",
  bpm: 100,
  meter: 4,
  right: "F4/1:0.5 A4/2:0.5 B4/3:3 | F4/1:0.5 A4/2:0.5 B4/3:3",
})

export const FLORESTA_PASSOS = piece({
  id: "floresta-passos",
  title: "Cinco notas da floresta",
  bpm: 84,
  meter: 4,
  right:
    "F4/1:0.5 A4/2:0.5 B4/3:0.5 C5/4:0.5 D5/5 C5/4 | C5/4:0.5 B4/3:0.5 A4/2:0.5 B4/3:0.5 F4/1:2 | " +
    "F4/1:0.5 A4/2:0.5 B4/3:0.5 A4/2:0.5 C5/4:0.5 B4/3:0.5 D5/5 | B4/3 A4/2 F4/1:2",
})

const FA = "F3+A3+C4/531:4"
const SOL = "G3+B3+D4/531:4"

export const VAIVEM = piece({
  id: "vaivem",
  title: "Fá e Sol na esquerda",
  bpm: 80,
  meter: 4,
  left: [FA, SOL, FA, SOL, FA].join(" | "),
})

export const CLAREIRA = piece({
  id: "clareira",
  title: "Clareira",
  credit: "Composição original do app",
  about: "No clima da floresta de Zelda: Fá de casa, o Si mágico e o vaivém entre Fá e Sol.",
  bpm: 96,
  meter: 4,
  right:
    "F4/1 A4/2 C5/4 A4/2 | B4/3:2 D5/5 B4/3 | C5/4 A4/2 F4/1 A4/2 | B4/3:4 | " +
    "F4/1 A4/2 B4/3 C5/4 | D5/5:2 C5/4 B4/3 | A4/2 B4/3 C5/4 B4/3 | D5/5:2 B4/3:2 | C5/4 A4/2 F4/1:2",
  left: [FA, SOL, FA, SOL, FA, SOL, FA, SOL, FA].join(" | "),
})

// ------------------------------------------------------------------ game songs you bring

/**
 * A copyrighted game song: the learner brings it as a MIDI file and the lesson uses it.
 * The lesson knows how the song opens, so it can move the file to the key and octave it taught.
 */
export interface SongSlot {
  id: string
  title: string
  game: string
  /** what to type in a search engine */
  search: string
  /** first note as taught (MIDI) and the semitones from it to the next notes */
  motif: { midi: number; steps: number[] }
  /** how the motif reads in words, for messages */
  motifName: string
}

export const SLOTS: Record<string, SongSlot> = {
  saria: {
    id: "saria",
    title: "Saria's Song",
    game: "The Legend of Zelda: Ocarina of Time",
    search: "saria's song piano midi",
    motif: { midi: 65, steps: [4, 6, 0, 4, 6] },
    motifName: "Fá, Lá, Si",
  },
}

/** The "Músicas" list, easiest first. `lesson` is where it is taught. */
export const SONGS: { piece: Piece; level: 1 | 2 | 3; lesson: string }[] = [
  { piece: ODE, level: 1, lesson: "primeira-melodia" },
  { piece: NINAR, level: 1, lesson: "compasso-3" },
  { piece: ESTRELINHA, level: 1, lesson: "mudar-posicao" },
  { piece: VILA, level: 2, lesson: "acompanhar" },
  { piece: PRELUDIO, level: 2, lesson: "arpejos" },
  { piece: FANFARRA, level: 2, lesson: "fanfarra" },
  { piece: CLAREIRA, level: 2, lesson: "floresta" },
  { piece: KOROBEINIKI, level: 3, lesson: "tom-menor" },
]
