import {
  ACORDES_ESQUERDA,
  BAIXO,
  CLAREIRA,
  ESTRELINHA,
  ESTRELINHA_INICIO,
  FANFARRA,
  FLORESTA_COMPARA,
  FLORESTA_PASSOS,
  FLORESTA_TRES,
  KOROBEINIKI,
  KOROBEINIKI_INICIO,
  NINAR,
  OCARINA,
  ODE,
  ODE_INICIO,
  PRELUDIO,
  PRELUDIO_INICIO,
  RITMO,
  VAIVEM,
  VILA,
} from "@/content/pieces"
import type { Hand } from "@/lib/music/fingering"
import type { Hands, Piece } from "@/lib/music/melody"
import type { ScaleDirection } from "@/lib/music/scales"

/**
 * Lessons are a list of small steps: one idea per screen.
 * The path goes from "never touched a keyboard" to playing game-style music:
 * notes → melodies → rhythm → left hand → chords → arpeggios, fanfares, minor keys.
 * Pitch classes: C=0 C♯=1 D=2 E♭=3 E=4 F=5 F♯=6 G=7 A♭=8 A=9 B♭=10 B=11. MIDI: middle C (C4) = 60.
 */

/** What the keyboard lights up on a step. */
export type Show =
  | { kind: "keys"; notes: number[]; fingers?: number[] }
  | { kind: "chord"; root: number; chord: string; inversion?: number }
  | { kind: "scale"; root: number; scale: string }
  /** a melody to listen to, drawn as a timeline */
  | { kind: "melody"; piece: Piece; hands?: Hands }
  /** a stretch of a song the learner imported (see SLOTS); bars count from 0, end not included */
  | { kind: "song"; slot: string; bars?: [number, number] }

/** Something the learner plays before moving on. */
export type Task =
  | { kind: "note"; pc: number }
  | { kind: "notes"; pcs: number[] }
  | { kind: "chord"; root: number; chord: string; inversion?: number }
  | { kind: "scale"; root: number; scale: string; direction?: ScaleDirection; hand?: Hand }
  /** five-finger position: the first 5 notes of the scale, up and back, one finger per key */
  | { kind: "five"; root: number; scale?: string; hand?: Hand }
  /** a melody, note by note: the keyboard waits for each one */
  | { kind: "melody"; piece: Piece; hands: Hands }
  /** the same, with a stretch of a song the learner imported */
  | { kind: "song"; slot: string; hands: Hands; bars?: [number, number] }

export interface Step {
  /** the one idea of this screen, in one sentence */
  title: string
  /** at most one short supporting sentence */
  text?: string
  show?: Show
  play?: Task
  /** don't light up the answer (the learner can still ask for it) */
  blind?: boolean
  /** a button to another page */
  link?: { to: string; label: string }
  /** asks for the MIDI file of a game song (a slot id); continuing waits for it */
  importSong?: string
  /** a button to the imported song's practice page (a slot id) */
  openSong?: string
}

export interface Part {
  title: string
  /** what you can play at the end of it */
  goal?: string
  optional?: boolean
}

export interface Lesson {
  id: string
  title: string
  part: string
  steps: Step[]
}

const say = (title: string, text?: string, show?: Show): Step => ({ title, text, show })
const play = (title: string, task: Task, text?: string): Step => ({ title, text, play: task })
const quiz = (title: string, task: Task, text?: string): Step => ({ title, text, play: task, blind: true })
const listen = (title: string, piece: Piece, text?: string): Step => ({ title, text, show: { kind: "melody", piece } })
const melody = (title: string, piece: Piece, hands: Hands = "right", text?: string): Step => ({
  title,
  text,
  play: { kind: "melody", piece, hands },
})

const songPart = (title: string, slot: string, hands: Hands, bars: [number, number], text?: string): Step => ({
  title,
  text,
  play: { kind: "song", slot, hands, bars },
})
const songListen = (title: string, slot: string, bars: [number, number], text?: string): Step => ({
  title,
  text,
  show: { kind: "song", slot, bars },
})

const keys = (notes: number[], fingers?: number[]): Show => ({ kind: "keys", notes, fingers })
const showChord = (root: number, chord: string, inversion?: number): Show => ({ kind: "chord", root, chord, inversion })
const showScale = (root: number, scale: string): Show => ({ kind: "scale", root, scale })

const note = (pc: number): Task => ({ kind: "note", pc })
const chord = (root: number, c: string, inversion?: number): Task => ({ kind: "chord", root, chord: c, inversion })
const scale = (root: number, s: string, direction: ScaleDirection = "up", hand: Hand = "right"): Task => ({
  kind: "scale",
  root,
  scale: s,
  direction,
  hand,
})
const five = (root: number, hand: Hand = "right", s?: string): Task => ({ kind: "five", root, hand, scale: s })

export const PARTS: Part[] = [
  { title: "Primeiros passos", goal: "Ode to Joy" },
  { title: "Ritmo e melodias", goal: "Canção de ninar e Twinkle, Twinkle, Little Star" },
  { title: "A mão esquerda", goal: "a Canção de ninar com as duas mãos" },
  { title: "Acordes", goal: "Tema da vila" },
  { title: "O som dos jogos", goal: "Fanfarra do herói e Korobeiniki, a música do Tetris" },
  { title: "Músicas dos jogos", goal: "Saria's Song, de Zelda" },
  { title: "Depois do básico", optional: true },
]

const [P1, P2, P3, P4, P5, P6, P7] = PARTS.map((p) => p.title)

export const LESSONS: Lesson[] = [
  // ------------------------------------------------------------ Primeiros passos
  {
    id: "postura",
    part: P1,
    title: "Postura e os dedos",
    steps: [
      say("Bem-vindo! Vamos do zero até as músicas dos jogos.", "Cada tela tem uma ideia só. Leia, toque e siga no seu ritmo."),
      say("Sente de frente para o meio do teclado.", "Pés no chão, costas retas, cotovelos um pouco à frente do corpo."),
      say("Deixe a mão arredondada.", "Como se segurasse uma bola pequena. Toque com a ponta dos dedos."),
      say(
        "Cada dedo tem um número.",
        "1 é o polegar, 2 o indicador, 3 o médio, 4 o anelar e 5 o mindinho.",
        keys([60, 62, 64, 65, 67], [1, 2, 3, 4, 5])
      ),
      say(
        "Na mão esquerda, os números são os mesmos.",
        "O polegar continua sendo 1. Ele só fica do outro lado.",
        keys([48, 50, 52, 53, 55], [5, 4, 3, 2, 1])
      ),
      say("Esses números vão aparecer em cima das teclas.", "Eles dizem qual dedo usar. É só seguir."),
    ],
  },
  {
    id: "teclado",
    part: P1,
    title: "Achando o Dó",
    steps: [
      say(
        "O teclado repete o mesmo desenho.",
        "São 7 teclas brancas e 5 pretas, de novo e de novo.",
        keys([60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71])
      ),
      say("As teclas pretas vêm em grupos de 2 e de 3.", "É olhando para elas que você se localiza.", keys([61, 63, 66, 68, 70])),
      say("O Dó fica logo à esquerda do grupo de 2 pretas.", "Em partituras e tutoriais, o Dó se chama C.", keys([48, 60, 72])),
      play("Toque um Dó. Qualquer um.", note(0)),
      say("O Dó do meio do teclado é o Dó central.", "É dele que a mão direita parte. Ele aparece como C4.", keys([60])),
      quiz("Agora sem ajuda: toque um Dó.", note(0), "Procure o grupo de 2 pretas."),
    ],
  },
  {
    id: "notas-brancas",
    part: P1,
    title: "As sete notas",
    steps: [
      say("Depois do Dó vêm Ré, Mi, Fá, Sol, Lá e Si.", "Depois do Si, começa outro Dó.", keys([60, 62, 64, 65, 67, 69, 71])),
      say("Cada nota tem uma letra.", "C, D, E, F, G, A e B. Começa no C e segue o alfabeto.", keys([60, 62, 64, 65, 67, 69, 71])),
      play("Toque o Ré (D).", note(2), "É a branca no meio do grupo de 2 pretas."),
      play("Toque o Mi (E).", note(4), "Logo à direita do grupo de 2 pretas."),
      play("Toque o Fá (F).", note(5), "Logo à esquerda do grupo de 3 pretas."),
      play("Toque o Sol (G).", note(7)),
      play("Toque o Lá (A).", note(9)),
      play("Toque o Si (B).", note(11)),
      quiz("Agora sem ajuda: o Sol (G).", note(7)),
      quiz("E o Mi (E).", note(4)),
    ],
  },
  {
    id: "posicao-do",
    part: P1,
    title: "A posição de Dó",
    steps: [
      say(
        "Coloque o polegar direito no Dó central.",
        "Cada dedo fica em uma tecla: Dó, Ré, Mi, Fá e Sol.",
        keys([60, 62, 64, 65, 67], [1, 2, 3, 4, 5])
      ),
      say("Essa é a posição de Dó.", "Muita música de iniciante cabe inteira aqui, sem mexer a mão."),
      play("Suba e desça, um dedo por tecla.", five(0)),
      say("Tente não olhar para os dedos.", "Sinta as teclas com a mão e deixe os olhos na tela."),
      play("De novo, agora mais leve.", five(0)),
    ],
  },
  {
    id: "primeira-melodia",
    part: P1,
    title: "Sua primeira música",
    steps: [
      listen("Esta é a Ode to Joy, de Beethoven.", ODE_INICIO, "Aperte Ouvir. Ela usa só as cinco notas da posição de Dó."),
      say("Cada barra colorida é uma nota.", "Barra mais comprida, nota mais longa. Barra mais alta, nota mais aguda."),
      melody("Toque o começo. O teclado espera você.", ODE_INICIO, "right", "Siga a tecla acesa e o número do dedo."),
      melody("Agora a música inteira.", ODE),
      say("Você tocou sua primeira música!", "Ela fica na aba Músicas, para treinar quando quiser."),
    ],
  },

  // ------------------------------------------------------------ Ritmo e melodias
  {
    id: "ritmo",
    part: P2,
    title: "Notas longas e curtas",
    steps: [
      say("Música tem um pulso, como um relógio.", "Bata o pé devagar: 1, 2, 3, 4. Cada batida é um tempo."),
      listen("Ouça notas que duram tempos diferentes.", RITMO, "O tamanho da barra mostra quanto tempo segurar a tecla."),
      say("Nota curta: 1 tempo. Nota longa: 2 ou 4 tempos.", "Conte em voz alta enquanto segura."),
      melody("Toque contando, e segure as notas longas.", RITMO, "right", "O app espera você, mas tente seguir o pulso."),
      melody("Volte na Ode to Joy, contando os tempos.", ODE_INICIO, "right", "Antes, aperte Ouvir e conte junto."),
    ],
  },
  {
    id: "compasso-3",
    part: P2,
    title: "Contando até 3",
    steps: [
      say("Nem toda música conta até 4.", "Valsas e canções de ninar contam 1, 2, 3. 1, 2, 3."),
      say("A Zelda's Lullaby, por exemplo, é contada em 3.", "Por isso ela balança, como um berço."),
      listen("Ouça esta canção de ninar, contando 1, 2, 3.", NINAR, "A primeira nota de cada grupo é longa: dura 2 tempos."),
      melody("Toque com a mão direita.", NINAR),
      say("Bonito! Você acabou de tocar em 3.", "E a mão nem saiu da posição de Dó."),
    ],
  },
  {
    id: "mudar-posicao",
    part: P2,
    title: "Abrindo a mão",
    steps: [
      say("Às vezes a melodia passa do Sol.", "Aí a mão precisa abrir um pouco."),
      say(
        "Em Twinkle, Twinkle, Little Star, o mindinho vai até o Lá.",
        "O dedo 4 fica no Sol e o 5 alcança o Lá, uma tecla depois.",
        keys([60, 67, 69], [1, 4, 5])
      ),
      listen("Ouça o começo.", ESTRELINHA_INICIO),
      melody("Toque o começo.", ESTRELINHA_INICIO, "right", "Depois do Lá, a mão volta para a posição de Dó."),
      melody("Agora a música inteira.", ESTRELINHA),
    ],
  },
  {
    id: "escala-maior",
    part: P2,
    title: "A escala e o polegar",
    steps: [
      say("Uma escala é uma escadinha de notas.", "Você sobe uma tecla de cada vez, de Dó até o próximo Dó."),
      say("A escala de Dó usa só as teclas brancas.", "Dó, Ré, Mi, Fá, Sol, Lá, Si e Dó.", showScale(0, "major")),
      say("São 8 notas e você tem 5 dedos.", "O truque é passar o polegar por baixo da mão."),
      say("Toque Dó, Ré e Mi com os dedos 1, 2 e 3.", undefined, keys([60, 62, 64], [1, 2, 3])),
      say("Com o 3 no Mi, passe o polegar por baixo até o Fá.", "O pulso não sobe. Quem anda é o polegar.", keys([64, 65], [3, 1])),
      say("Daí é só seguir com 1, 2, 3, 4 e 5.", "Fá, Sol, Lá, Si e Dó.", keys([65, 67, 69, 71, 72], [1, 2, 3, 4, 5])),
      play("Toque a escala de Dó subindo.", scale(0, "major"), "Devagar. A próxima tecla e o dedo aparecem no teclado."),
      play("Agora subindo e descendo.", scale(0, "major", "updown"), "Na volta, o dedo 3 passa por cima do polegar."),
      say("Com isso, a mão anda pelo teclado inteiro.", "As melodias dos jogos fazem isso o tempo todo."),
    ],
  },

  // ------------------------------------------------------------ A mão esquerda
  {
    id: "mao-esquerda",
    part: P3,
    title: "A mão esquerda",
    steps: [
      say("Agora é a vez da esquerda.", "Ela costuma tocar as notas graves, que dão a base da música."),
      say(
        "Coloque o mindinho esquerdo no Dó abaixo do central.",
        "Os outros dedos ficam em Ré, Mi, Fá e Sol. O polegar fica no Sol.",
        keys([48, 50, 52, 53, 55], [5, 4, 3, 2, 1])
      ),
      play("Suba e desça com a esquerda.", five(0, "left")),
      say("Na esquerda, subir começa pelo mindinho.", "É o espelho da mão direita."),
      play("De novo, devagar.", five(0, "left")),
    ],
  },
  {
    id: "baixo",
    part: P3,
    title: "Notas graves",
    steps: [
      say("Uma nota grave e longa já faz uma base.", "É o que o baixo faz numa banda."),
      listen("Ouça: Dó, Fá, Sol e Dó, cada um com 4 tempos.", BAIXO),
      melody("Toque com a mão esquerda, segurando cada nota.", BAIXO, "left"),
      say("Dó, Fá e Sol são a base de muita música.", "Você vai encontrar esse trio de novo nos acordes."),
    ],
  },
  {
    id: "maos-juntas",
    part: P3,
    title: "As duas mãos juntas",
    steps: [
      say("Tocar com as duas mãos é o maior desafio do começo.", "O segredo: cada mão sozinha primeiro, depois juntas, devagar."),
      melody("Primeiro, a mão direita.", NINAR, "right"),
      melody("Agora só a esquerda.", NINAR, "left", "Enquanto isso, o app toca a direita para você."),
      say("Agora juntas.", "Quando duas teclas acendem ao mesmo tempo, aperte as duas de uma vez."),
      melody("As duas mãos.", NINAR, "both"),
      say("Isso foi difícil, e você conseguiu!", "Se travar, volte para uma mão só. Todo pianista treina assim."),
    ],
  },

  // ------------------------------------------------------------ Acordes
  {
    id: "triades-maiores",
    part: P4,
    title: "Acordes maiores",
    steps: [
      say("Um acorde é tocar três notas juntas.", "É ele que dá o clima por trás da melodia."),
      say("Dó maior tem Dó, Mi e Sol.", "Na cifra, só a letra: C.", showChord(0, "maj")),
      say("Use os dedos 1, 3 e 5 da mão direita.", "Os dedos 2 e 4 ficam no ar, por cima das teclas puladas.", showChord(0, "maj")),
      play("Toque o Dó maior (C).", chord(0, "maj")),
      say("A receita: pegue uma tecla branca, pule uma, pegue, pule, pegue.", "Funciona começando em outras notas também.", showChord(5, "maj")),
      play("Toque o Fá maior (F).", chord(5, "maj")),
      play("Toque o Sol maior (G).", chord(7, "maj")),
      quiz("Agora sem ajuda: o Dó maior (C).", chord(0, "maj")),
    ],
  },
  {
    id: "triades-menores",
    part: P4,
    title: "Acordes menores",
    steps: [
      say("Acordes menores soam tristes ou misteriosos.", "Muito tema de floresta, caverna e despedida usa eles."),
      say("Lá menor tem Lá, Dó e Mi.", "Na cifra, um m depois da letra: Am.", showChord(9, "min")),
      play("Toque o Lá menor (Am).", chord(9, "min"), "Só teclas brancas, dedos 1, 3 e 5."),
      play("Toque o Ré menor (Dm).", chord(2, "min")),
      play("Toque o Mi menor (Em).", chord(4, "min")),
      say("Do maior para o menor, só a nota do meio desce.", "Dó maior tem Mi. Dó menor tem Mi bemol, a preta ao lado.", showChord(0, "min")),
      play("Toque o Dó maior (C).", chord(0, "maj")),
      play("Agora o Dó menor (Cm).", chord(0, "min"), "Só o dedo do meio desce uma tecla."),
    ],
  },
  {
    id: "acompanhar",
    part: P4,
    title: "Acompanhar com a esquerda",
    steps: [
      say("Na maioria das músicas, a esquerda faz os acordes e a direita, a melodia.", "Vamos montar três acordes que quase não mexem a mão."),
      say("Dó maior, com o mindinho no Dó.", "Dedos 5, 3 e 1: Dó, Mi e Sol.", keys([48, 52, 55], [5, 3, 1])),
      say("Fá maior, com o mindinho parado no Dó.", "Dedos 5, 2 e 1: Dó, Fá e Lá. São as notas do Fá, em outra ordem.", keys([48, 53, 57], [5, 2, 1])),
      say("Sol com sétima: o mindinho desce para o Si.", "Dedos 5, 2 e 1: Si, Fá e Sol. Esse acorde pede para voltar ao Dó.", keys([47, 53, 55], [5, 2, 1])),
      melody("Toque os três, segurando cada um.", ACORDES_ESQUERDA, "left"),
      listen("Ouça o Tema da vila.", VILA, "A direita faz a melodia. A esquerda segura esses acordes."),
      melody("Toque a melodia com a direita.", VILA, "right"),
      melody("Agora os acordes com a esquerda.", VILA, "left", "O app toca a melodia junto."),
      melody("As duas mãos juntas.", VILA, "both"),
    ],
  },

  // ------------------------------------------------------------ O som dos jogos
  {
    id: "arpejos",
    part: P5,
    title: "Arpejos",
    steps: [
      say("Arpejo é um acorde tocado uma nota de cada vez.", "Em vez de apertar tudo junto, você sobe e desce por ele."),
      say("O Prelúdio de Final Fantasy é quase todo feito de arpejos.", "É aquele som de harpa que sobe e desce."),
      say("Arpejo de Dó: Dó, Mi, Sol e o Dó de cima.", "Dedos 1, 2, 3 e 5. A mão abre bem.", keys([60, 64, 67, 72], [1, 2, 3, 5])),
      listen("Ouça quatro acordes em arpejo.", PRELUDIO_INICIO, "Dó, Lá menor, Fá e Sol."),
      melody("Toque, um acorde de cada vez.", PRELUDIO_INICIO, "right", "A mão pula para o próximo acorde e mantém o formato."),
      say("Se tiver pedal, pise nele e segure.", "As notas continuam soando juntas, e o arpejo vira uma cascata."),
      melody("O prelúdio inteiro, com a esquerda no baixo.", PRELUDIO, "both"),
    ],
  },
  {
    id: "fanfarra",
    part: P5,
    title: "Fanfarra de herói",
    steps: [
      say("Toda aventura começa com uma fanfarra.", "Pense na abertura de Dragon Quest: firme, como um desfile."),
      say("O segredo é o ritmo: longa, curtinha, longa.", "A nota curta empurra para a próxima."),
      listen("Ouça a Fanfarra do herói.", FANFARRA),
      melody("Toque a melodia.", FANFARRA, "right", "Toque firme, com a ponta do dedo."),
      melody("Agora com os acordes na esquerda.", FANFARRA, "both", "São os mesmos três acordes do Tema da vila."),
    ],
  },
  {
    id: "tom-menor",
    part: P5,
    title: "Melodias em tom menor",
    steps: [
      say("Batalhas e temas sombrios usam muito o tom menor.", "Ys, Chrono Trigger e Final Fantasy estão cheios deles."),
      say(
        "A posição de Lá menor começa com o polegar no Lá.",
        "Lá, Si, Dó, Ré e Mi. Só teclas brancas, mas a casa agora é o Lá.",
        keys([57, 59, 60, 62, 64], [1, 2, 3, 4, 5])
      ),
      play("Suba e desça na posição de Lá menor.", five(9, "right", "minor")),
      listen("Ouça Korobeiniki, uma canção russa antiga.", KOROBEINIKI_INICIO, "Você conhece: é a música do Tetris."),
      melody("Toque o começo. Ele cabe inteiro nessa posição.", KOROBEINIKI_INICIO),
      melody("Agora a música toda.", KOROBEINIKI, "right", "Na segunda parte a mão muda de lugar. Siga os números dos dedos."),
    ],
  },
  // ------------------------------------------------------------ Músicas dos jogos
  {
    id: "floresta",
    part: P6,
    title: "O som da floresta",
    steps: [
      say("A floresta de Zelda tem um som só dela.", "Nesta lição você descobre de onde ele vem. Na próxima, toca Saria's Song."),
      say("Tudo gira em torno do Fá.", "O Fá é a casa: a música sai dele e volta para ele.", keys([65])),
      listen(
        "Ouça a diferença: primeiro com Si bemol, depois com Si.",
        FLORESTA_COMPARA,
        "O primeiro soa comum. O segundo soa mágico, meio travesso."
      ),
      say(
        "O segredo é o Si branco em cima do Fá.",
        "Esse som tem nome: modo lídio. Você só precisa lembrar de Fá com Si.",
        keys([65, 71])
      ),
      say(
        "Polegar no Fá, logo acima do Dó central.",
        "Indicador no Lá e médio no Si. O Sol fica livre, embaixo da mão.",
        keys([65, 69, 71], [1, 2, 3])
      ),
      melody("Fá, Lá, Si. Suba e desça.", FLORESTA_TRES, "right", "A mão fica parada. Só os dedos se mexem."),
      listen("Agora com ritmo: curta, curta, longa.", OCARINA, "É a canção que a Saria ensina ao Link na ocarina."),
      melody("Toque o trecho de Saria's Song.", OCARINA),
      say(
        "Para a música toda, a mão abre mais um pouco.",
        "Anelar no Dó e mindinho no Ré. Cinco dedos: Fá, Lá, Si, Dó e Ré.",
        keys([65, 69, 71, 72, 74], [1, 2, 3, 4, 5])
      ),
      melody("Passeie pelas cinco notas.", FLORESTA_PASSOS, "right", "As barras curtinhas são notas rápidas. Comece devagar."),
      say("Agora a esquerda: o vaivém da floresta.", "Acorde de Fá, acorde de Sol, e de volta. Esse balanço deixa a música no ar."),
      say("O acorde de Fá na esquerda.", "Mindinho no Fá, médio no Lá, polegar no Dó.", keys([53, 57, 60], [5, 3, 1])),
      say(
        "Para o Sol, a mão inteira anda uma tecla para a direita.",
        "O formato não muda: Sol, Si e Ré.",
        keys([55, 59, 62], [5, 3, 1])
      ),
      melody("Vá e volte entre os dois.", VAIVEM, "left", "Levante a mão inteira e pouse uma tecla ao lado."),
      listen("Juntando tudo: Clareira.", CLAREIRA, "Uma música feita para o app, com as mesmas notas e o mesmo vaivém."),
      melody("Toque a melodia.", CLAREIRA, "right", "O app toca os acordes junto."),
      melody("Agora as duas mãos.", CLAREIRA, "both", "Os acordes mudam no começo de cada compasso."),
    ],
  },
  {
    id: "saria",
    part: P6,
    title: "Saria's Song",
    steps: [
      say(
        "Agora, a música de verdade.",
        "Saria's Song tem direitos autorais, então não vem pronta no app. Você traz o arquivo e o app monta a aula."
      ),
      {
        title: "Ache um arquivo MIDI de Saria's Song.",
        text: "Procure por “saria's song piano midi”. Versões para piano solo funcionam melhor.",
        importSong: "saria",
      },
      songListen("Ouça o primeiro pedaço.", "saria", [0, 4], "São 4 compassos. Repare no Fá, Lá, Si que você já conhece."),
      songPart(
        "Mão direita, só esse pedaço.",
        "saria",
        "right",
        [0, 4],
        "Polegar no Fá. Quando a melodia subir, abra a mão como na lição anterior."
      ),
      songPart("Agora a esquerda, no mesmo pedaço.", "saria", "left", [0, 4], "O app toca a melodia junto."),
      songPart("As duas mãos juntas.", "saria", "both", [0, 4], "Devagar. Se travar, volte para uma mão só."),
      songListen("Ouça o próximo pedaço.", "saria", [4, 8]),
      songPart("Mão direita.", "saria", "right", [4, 8]),
      songPart("Agora as duas mãos.", "saria", "both", [4, 8]),
      {
        title: "O resto da música está na aba Músicas.",
        text: "Lá ela fica inteira: escolha a mão, ouça devagar e clique numa nota para começar dali.",
        openSong: "saria",
      },
    ],
  },
  {
    id: "sua-musica",
    part: P6,
    title: "Qualquer música que você quiser",
    steps: [
      say(
        "Você fez isso com Saria's Song. Funciona com qualquer música.",
        "Zelda's Lullaby, Chrono Trigger, Final Fantasy, Dragon Quest, Ys: o caminho é o mesmo."
      ),
      say("Ache um arquivo MIDI da música.", "Procure o nome da música seguido de piano MIDI. Versões para piano solo funcionam melhor."),
      {
        title: "Na aba Músicas, importe o arquivo.",
        text: "O app separa as mãos e vira uma aula nota por nota, igual às daqui.",
        link: { to: "/musicas", label: "Abrir Músicas" },
      },
      say("Aprenda em pedaços.", "Ouça, toque a direita sozinha, depois a esquerda, depois juntas. Um trecho de cada vez."),
      say("E devagar. Sempre devagar.", "A velocidade vem sozinha com a repetição."),
    ],
  },

  // ------------------------------------------------------------ Depois do básico
  {
    id: "inversoes",
    part: P7,
    title: "Inversões",
    steps: [
      say("Dá para tocar as notas de um acorde em outra ordem.", "Continua o mesmo acorde. Só muda a nota de baixo."),
      say("O jeito normal: Dó embaixo.", "Dedos 1, 3 e 5.", showChord(0, "maj", 0)),
      say("Leve o Dó lá para cima: Mi, Sol, Dó.", "É a 1ª inversão, escrita C/E. Dedos 1, 2 e 5.", showChord(0, "maj", 1)),
      play("Toque C com o Mi embaixo (C/E).", chord(0, "maj", 1)),
      say("Leve o Mi para cima também: Sol, Dó, Mi.", "É a 2ª inversão, escrita C/G. Dedos 1, 3 e 5.", showChord(0, "maj", 2)),
      play("Toque C com o Sol embaixo (C/G).", chord(0, "maj", 2)),
      say(
        "Inversões servem para trocar de acorde mexendo pouco a mão.",
        "Foi o que você fez na esquerda: o Fá com o Dó embaixo (F/C).",
        showChord(5, "maj", 2)
      ),
      play("Toque C.", chord(0, "maj", 0)),
      play("Agora F com o Dó embaixo (F/C).", chord(5, "maj", 2)),
      play("E volte para C.", chord(0, "maj", 0)),
    ],
  },
  {
    id: "tetrades",
    part: P7,
    title: "Acordes com sétima",
    steps: [
      say("Empilhe mais uma nota e o acorde fica mais rico.", "Essa quarta nota se chama sétima. Chrono Trigger usa muito esse som."),
      say("C7M: Dó maior mais o Si.", "Som suave, sonhador.", showChord(0, "maj7")),
      play("Toque C7M.", chord(0, "maj7")),
      say("G7: Sol maior mais o Fá.", "Som de tensão, que pede para voltar ao C.", showChord(7, "7")),
      play("Toque G7.", chord(7, "7")),
      say("Dm7: Ré menor mais o Dó.", "Som relaxado.", showChord(2, "m7")),
      play("Toque Dm7.", chord(2, "m7")),
      quiz("Agora sem ajuda: Am7.", chord(9, "m7")),
    ],
  },
  {
    id: "menor-harmonica",
    part: P7,
    title: "O som épico do tom menor",
    steps: [
      say("Em Lá menor, troque o Sol por Sol sustenido.", "Essa escala se chama menor harmônica. Soa épica, quase árabe.", showScale(9, "harmonic-minor")),
      play("Toque a escala de Lá menor harmônica.", scale(9, "harmonic-minor")),
      say("Com o Sol sustenido nasce o E7.", "Mi, Sol sustenido, Si e Ré. É o acorde de suspense das batalhas.", showChord(4, "7")),
      play("Toque E7.", chord(4, "7")),
      play("Agora resolva no Am.", chord(9, "min"), "Ouviu como ele chega em casa?"),
    ],
  },
]

export const LESSON_BY_ID: Record<string, Lesson> = Object.fromEntries(LESSONS.map((l) => [l.id, l]))
