import { ODE } from "./pieces"
import { piece, type Piece } from "@/lib/music/melody"

export interface Round {
  title: string
  text: string
  hint: string
  from: number
  to: number
  check?: boolean
}

export interface Foundation {
  id: string
  title: string
  aim: string
  question: string
  answers: string[]
  correct: number
  explanation: string
  music: Piece
  steps: Round[]
  // Map the old slide index to the practical task that teaches the same idea.
  legacy: number[]
}

function exercise(id: string, title: string, right: string) {
  return piece({ id: "aula-" + id, title, right, bpm: 72, meter: 4 })
}

export const foundations: Foundation[] = [
  {
    id: "postura",
    title: "Postura e os dedos",
    aim: "Prepare a mão direita e toque suas três primeiras notas.",
    question: "Qual é o dedo 1 da mão direita?",
    answers: ["Indicador", "Polegar", "Mindinho"],
    correct: 1,
    explanation:
      "Nas duas mãos, o polegar é o 1. Depois vêm indicador (2), médio (3), anelar (4) e mindinho (5).",
    music: exercise("postura", "Postura e os dedos", "C4/1 D4/2 E4/3 D4/2 C4/1"),
    legacy: [0, 0, 0, 0, 0, 1],
    steps: [
      {
        title: "Três dedos, três teclas",
        text: "Sente-se de frente para o meio do piano, com os pés apoiados. Arredonde a mão sem apertar. Toque Dó, Ré e Mi com os dedos 1, 2 e 3.",
        hint: "Comece com o polegar na branca logo antes de duas pretas.",
        from: 0,
        to: 3,
      },
      {
        title: "Agora faça o caminho de volta",
        text: "Volte pelas mesmas teclas, começando pelo dedo 3. Solte uma tecla ao tocar a próxima.",
        hint: "Comece pelo Mi. Volte uma tecla branca por vez até o polegar.",
        from: 2,
        to: 5,
        check: true,
      },
    ],
  },
  {
    id: "teclado",
    title: "Achando o Dó",
    aim: "Use as teclas pretas para encontrar o Dó em qualquer oitava.",
    question: "Onde fica o Dó?",
    answers: ["Entre duas pretas", "Antes de três pretas", "Antes de duas pretas"],
    correct: 2,
    explanation:
      "As pretas formam grupos de duas e de três. A branca logo à esquerda do grupo de duas é o Dó. A letra C representa essa nota.",
    music: exercise("teclado", "Achando o Dó", "C4/1 D4/2 C4/1"),
    legacy: [0, 0, 0, 0, 1, 1],
    steps: [
      {
        title: "Encontre o Dó central",
        text: "O Dó do meio aparece como C4. Toque Dó, vá para a branca entre as duas pretas e volte ao Dó.",
        hint: "A branca entre as duas pretas é o Ré.",
        from: 0,
        to: 3,
      },
      {
        title: "Toque um Dó",
        text: "Escolha qualquer oitava. Tente encontrar um Dó só pelo desenho das teclas.",
        hint: "Procure duas teclas pretas juntas. Olhe a tecla branca logo à esquerda.",
        from: 0,
        to: 1,
        check: true,
      },
    ],
  },
  {
    id: "notas-brancas",
    title: "As sete notas",
    aim: "Reconheça as sete notas pelas letras e pelos grupos de teclas pretas.",
    question: "Qual nota vem logo depois do Mi nas teclas brancas?",
    answers: ["Fá", "Sol", "Ré"],
    correct: 0,
    explanation:
      "Dó, Ré, Mi, Fá, Sol, Lá e Si correspondem a C, D, E, F, G, A e B. Depois do Si, o desenho recomeça no Dó.",
    music: exercise("notas", "As sete notas", "C4/1 D4/2 E4/3 F4/1 G4/2 A4/3 B4/4 G4/5 E4/3 F4/4"),
    legacy: [0, 0, 0, 0, 1, 1, 1, 1, 2, 2],
    steps: [
      {
        title: "O grupo de duas pretas",
        text: "Toque Dó, Ré e Mi. O Ré fica entre as duas pretas e o Mi logo depois delas.",
        hint: "Use o indicador no Ré, entre o polegar e o médio.",
        from: 0,
        to: 3,
      },
      {
        title: "O grupo de três pretas",
        text: "Mova a mão. Comece com o polegar no Fá e toque Fá, Sol, Lá e Si.",
        hint: "O Fá é a branca logo antes de três pretas. O Si fica depois da última.",
        from: 3,
        to: 7,
      },
      {
        title: "Encontre Sol, Mi e Fá",
        text: "Toque essas três notas na ordem pedida, na mesma oitava.",
        hint: "Sol fica entre as duas primeiras pretas do grupo de três. Mi e Fá são vizinhas.",
        from: 7,
        to: 10,
        check: true,
      },
    ],
  },
  {
    id: "posicao-do",
    title: "A posição de Dó",
    aim: "Suba e desça pelas cinco teclas que vai usar na melodia.",
    question: "Com o polegar direito no Dó e um dedo em cada branca, quem toca o Sol?",
    answers: ["O médio", "O anelar", "O mindinho"],
    correct: 2,
    explanation:
      "Na posição de Dó, cada dedo da direita cuida de uma tecla. O polegar toca Dó, o indicador Ré, o médio Mi, o anelar Fá e o mindinho Sol.",
    music: exercise("posicao", "A posição de Dó", "C4/1 D4/2 E4/3 F4/4 G4/5 F4/4 E4/3 D4/2 C4/1"),
    legacy: [0, 0, 0, 1, 1],
    steps: [
      {
        title: "Uma tecla por dedo",
        text: "Toque de Dó até Sol com a mão direita. Mantenha o pulso solto e deixe os dedos perto das teclas.",
        hint: "Use os cinco dedos em ordem, do polegar ao mindinho.",
        from: 0,
        to: 5,
      },
      {
        title: "Suba e desça sem parar",
        text: "Toque de Dó até Sol e volte até Dó. Toque o Sol só uma vez. Procure manter o mesmo pulso.",
        hint: "Na volta, use os dedos 4, 3, 2 e 1. Volte pelo Fá.",
        from: 0,
        to: 9,
        check: true,
      },
    ],
  },
  {
    id: "primeira-melodia",
    title: "Sua primeira música",
    aim: "Junte as cinco notas da mão direita para tocar Ode to Joy, de Beethoven.",
    question: "A melodia começa no Mi. Na posição de Dó, com qual dedo você começa?",
    answers: ["1 · Polegar", "3 · Médio", "5 · Mindinho"],
    correct: 1,
    explanation:
      "O Mi fica no meio da posição de Dó. Comece com o dedo 3 e deixe o anelar e o mindinho prontos para Fá e Sol.",
    music: { ...ODE, notes: ODE.notes.filter((n) => n.hand === "right") },
    legacy: [0, 0, 0, 3, 3],
    steps: [
      {
        title: "As primeiras quatro notas",
        text: "Ouça a demonstração de Ode to Joy. Depois toque Mi, Mi, Fá e Sol. Solte o Mi antes de repeti-lo.",
        hint: "Dedos 3, 3, 4 e 5.",
        from: 0,
        to: 4,
      },
      {
        title: "Complete a primeira frase",
        text: "Volte ao começo e continue até o Ré longo. Escute quanto tempo dura cada nota.",
        hint: "Depois das quatro primeiras notas, repita o Sol e desça até o Ré.",
        from: 0,
        to: 15,
      },
      {
        title: "Como começa a música?",
        text: "Toque de memória as quatro primeiras notas de Ode to Joy.",
        hint: "Comece com o dedo 3 duas vezes. Depois avance duas teclas brancas.",
        from: 0,
        to: 4,
        check: true,
      },
      {
        title: "Ode to Joy inteira",
        text: "Toque a melodia com a mão direita. A segunda frase é parecida com a primeira, mas termina no Dó.",
        hint: "Na última parte, toque Ré, Dó e repita o Dó.",
        from: 0,
        to: 30,
      },
    ],
  },
]
export const readings: Foundation[] = [
  {
    id: "ler-sol",
    title: "Clave de Sol",
    aim: "Leia Dó, Ré e Mi na pauta da mão direita.",
    question: "Quando as notas sobem na pauta, para que lado você toca?",
    answers: ["Para a esquerda", "Para a direita", "Na mesma tecla"],
    correct: 1,
    explanation:
      "Leia da esquerda para a direita. Na clave de Sol, o Dó central tem um risquinho abaixo das cinco linhas. O Ré fica logo acima dele e o Mi na primeira linha, contando de baixo.",
    music: exercise("ler-sol", "Clave de Sol", "C4/1 D4/2 E4/3 D4/2 E4/3 D4/2 C4/1 E4/3"),
    legacy: [],
    steps: [
      {
        title: "Da linha extra até o Mi",
        text: "Toque Dó, Ré, Mi e Ré. A linha dourada indica a nota da vez. Observe a altura de cada bolinha e a tecla correspondente.",
        hint: "Encontre o Dó pelo pequeno traço que atravessa a nota.",
        from: 0,
        to: 4,
      },
      {
        title: "Leia quatro notas",
        text: "Agora só com a partitura. Toque cada nota que chega à linha dourada.",
        hint: "A primeira nota está na linha de baixo da pauta. Essa linha é o Mi.",
        from: 4,
        to: 8,
        check: true,
      },
    ],
  },
  {
    id: "ler-ritmo",
    title: "Duração e pausas",
    aim: "Relacione o formato das notas com o comprimento das barras.",
    question: "Em 4/4, quantos tempos vale a nota vazada com haste?",
    answers: ["Um tempo", "Dois tempos", "Quatro tempos"],
    correct: 1,
    explanation:
      "A semínima tem cabeça cheia e vale um tempo. A mínima é vazada, tem haste e vale dois. A semibreve é vazada sem haste e vale quatro. O sinal entre notas indica silêncio.",
    music: exercise(
      "ler-ritmo",
      "Duração e pausas",
      "C4/1:2 D4/2 E4/3 G4/5:4 C4/1 r D4/2:2 E4/3 F4/4 G4/5:2"
    ),
    legacy: [],
    steps: [
      {
        title: "Veja quanto tempo segurar",
        text: "Conte até quatro por compasso. Toque Dó por dois tempos, Ré e Mi por um cada, e Sol por quatro. Ouça a demonstração.",
        hint: "O comprimento da barra acompanha a duração escrita.",
        from: 0,
        to: 4,
      },
      {
        title: "Deixe a pausa soar",
        text: "Aguarde um tempo no sinal de pausa após a primeira nota. Vou observar os intervalos entre os ataques.",
        hint: "Conte um no Dó, dois em silêncio, três e quatro no Ré.",
        from: 4,
        to: 9,
        check: true,
      },
    ],
  },
  {
    id: "ler-fa",
    title: "Clave de Fá",
    aim: "Encontre as notas graves com a mão esquerda.",
    question: "Qual linha os dois pontos da clave de Fá cercam?",
    answers: ["A primeira de baixo", "A quarta de baixo", "A terceira de baixo"],
    correct: 1,
    explanation:
      "Os dois pontos marcam a linha do Fá. Descendo pela pauta, vêm Mi no espaço abaixo, Ré na linha central e Dó no espaço logo abaixo do Ré.",
    music: piece({
      id: "aula-ler-fa",
      title: "Clave de Fá",
      left: "F3/2 E3/3 D3/4 C3/5 C3/5 D3/4 F3/2 E3/3",
      meter: 4,
      bpm: 68,
    }),
    legacy: [],
    steps: [
      {
        title: "Localize o Fá",
        text: "Comece com o indicador esquerdo no Fá abaixo do Dó central e desça pelas teclas brancas até o Dó. No computador, use Z para descer uma oitava e X para voltar.",
        hint: "O mindinho esquerdo toca o Dó grave.",
        from: 0,
        to: 4,
      },
      {
        title: "Leia na clave de Fá",
        text: "Toque o novo desenho com a mão esquerda. Use os dois pontos para se localizar.",
        hint: "O primeiro espaço abaixo da linha do meio é o Dó.",
        from: 4,
        to: 8,
        check: true,
      },
    ],
  },
  {
    id: "ler-juntas",
    title: "Duas pautas, duas mãos",
    aim: "Leia notas simultâneas nas claves de Sol e Fá.",
    question: "O que fazer quando uma nota está exatamente acima da outra?",
    answers: ["Tocar juntas", "Tocar primeiro a de baixo", "Alternar as mãos"],
    correct: 0,
    explanation:
      "Notas alinhadas na vertical começam juntas. Aqui a mão direita lê a pauta de cima em azul e a esquerda lê a de baixo em laranja.",
    music: piece({
      id: "aula-ler-juntas",
      title: "Duas pautas",
      right: "C4/1 D4/2 E4/3:2 E4/3 D4/2 C4/1:2",
      left: "C3/5:2 E3/3:2 E3/3:2 C3/5:2",
      meter: 4,
      bpm: 66,
    }),
    legacy: [],
    steps: [
      {
        title: "Alinhe as mãos",
        text: "Toque dois Dós e sustente o mais grave enquanto a direita avança. No computador, ajuste a oitava com Z ou X até A tocar Dó3 e K tocar Dó4.",
        hint: "Os polegares ficam voltados para o centro do teclado.",
        from: 0,
        to: 3,
      },
      {
        title: "Leia as duas pautas",
        text: "Toque juntas as notas que atravessam a linha dourada ao mesmo tempo.",
        hint: "Comece com dois Mis separados por uma oitava.",
        from: 3,
        to: 6,
        check: true,
      },
    ],
  },
]

export const foundationFor = (id: string) => [...foundations, ...readings].find((unit) => unit.id === id)
export const placement = foundations.slice(1, 4)
export function checkpoint(unit: Foundation) {
  return unit.steps.findIndex((step) => step.check)
}
