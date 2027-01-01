import { runtimeLocale } from "@/i18n/runtime"
import { midiLabel, mod12, type Notation } from "@/lib/music/notes"
import type { Trouble } from "@/lib/teacher/assessment"
import type { Course, Window } from "@/lib/teacher/course"
import { afterDays } from "@/lib/teacher/plan"

const copy = {
  "pt-BR": {
    hands: { right: "Mão direita", left: "Mão esquerda", both: "Duas mãos" },
    goals: { song: "Música", scale: "Escala", chord: "Acorde" },
    chordBlock: "Acorde em bloco",
    arpeggioChord: "Arpejo e acorde",
    arpeggio: "Arpejo",
    upDown: "Subida e descida",
    ascent: "Subida",
    descent: "Descida",
    turn: "Mudança de direção",
    bar: "Compasso ",
    bars: "Compassos ",
    barsJoin: " a ",
    today: "Hoje",
    tomorrow: "Amanhã",
    checkNotes: "Confira as notas de ",
    andBass: " e a posição do baixo. Prepare o acorde antes de tocar.",
    missed: "Faltou tocar ",
    onTime: " no tempo. Retome o trecho um pouco antes.",
    at: "Em ",
    played: ", você tocou ",
    tryReach: ". Tente chegar em ",
    withoutStop: " sem parar.",
    releasedEarly: "Você soltou uma tecla antes de completar ",
    prepareTogether: ". Prepare os dedos e toque todas as notas juntas.",
    apart: "As notas de ",
    msApart: " saíram com ",
    msDiff: " ms de diferença. Prepare as teclas antes de tocar juntas.",
    pauseAt: "Pausa em ",
    rushed: "Você acelerou em ",
    were: ". Foram ",
    ms: " ms. Pelo seu andamento, seriam cerca de ",
    msExpected: " ms. ",
    thumbAdvice: "Observe a passagem do polegar na demonstração lenta.",
    pulseAdvice: "Ouça o trecho e mantenha o pulso.",
  },
  en: {
    hands: { right: "Right hand", left: "Left hand", both: "Both hands" },
    goals: { song: "Song", scale: "Scale", chord: "Chord" },
    chordBlock: "Block chord",
    arpeggioChord: "Arpeggio and chord",
    arpeggio: "Arpeggio",
    upDown: "Up and down",
    ascent: "Ascending",
    descent: "Descending",
    turn: "Change of direction",
    bar: "Measure ",
    bars: "Measures ",
    barsJoin: "–",
    today: "Today",
    tomorrow: "Tomorrow",
    checkNotes: "Check the notes in ",
    andBass: " and the bass position. Prepare the chord before you play.",
    missed: "You missed ",
    onTime: " on time. Restart the passage a little earlier.",
    at: "At ",
    played: ", you played ",
    tryReach: ". Try to reach ",
    withoutStop: " without stopping.",
    releasedEarly: "You released a key before finishing ",
    prepareTogether: ". Prepare your fingers and play all the notes together.",
    apart: "The notes in ",
    msApart: " were ",
    msDiff: " ms apart. Prepare the keys before playing them together.",
    pauseAt: "Pause at ",
    rushed: "You rushed at ",
    were: ". That was ",
    ms: " ms. At your tempo it should be about ",
    msExpected: " ms. ",
    thumbAdvice: "Watch the thumb tuck in the slow demo.",
    pulseAdvice: "Listen to the passage and keep the pulse.",
  },
} as const

function t() {
  return copy[runtimeLocale() === "en" ? "en" : "pt-BR"]
}

export const handLabel = new Proxy(copy["pt-BR"].hands, {
  get(_target, prop) {
    if (prop === "right" || prop === "left" || prop === "both") return t().hands[prop]
    return Reflect.get(copy["pt-BR"].hands, prop)
  },
})

export const goalLabel = new Proxy(copy["pt-BR"].goals, {
  get(_target, prop) {
    if (prop === "song" || prop === "scale" || prop === "chord") return t().goals[prop]
    return Reflect.get(copy["pt-BR"].goals, prop)
  },
})

export const noteLabel = (course: Course, midi: number, notation: Notation) =>
  midiLabel(midi, notation, course.spelling[mod12(midi)])

export function windowLabel(course: Course, { from, to }: Window) {
  const c = t()
  if (course.goal.kind === "chord") {
    if (from === course.steps.length - 1) return c.chordBlock
    return to === course.steps.length ? c.arpeggioChord : c.arpeggio
  }
  if (course.goal.kind === "scale") {
    if (!from && to === course.steps.length) return c.upDown
    const middle = Math.floor(course.steps.length / 2)
    return to <= middle + 1 ? c.ascent : from >= middle ? c.descent : c.turn
  }
  const bar = (i: number) => 1 + Math.floor(course.steps[i].at / course.meter)
  return bar(from) === bar(to - 1)
    ? c.bar + bar(from)
    : c.bars + bar(from) + c.barsJoin + bar(to - 1)
}

export function feedback(course: Course, trouble: Trouble, notation: Notation) {
  const c = t()
  const step = (i: number) =>
    course.steps[i]?.notes.map((n) => noteLabel(course, n.midi + (trouble.offset ?? 0), notation)).join(" + ")
  const to = step(trouble.index)
  const transition = trouble.index ? step(trouble.index - 1) + " → " + to : to
  const turn = course.targets.crossing?.includes(trouble.index)
  const advice = turn ? c.thumbAdvice : c.pulseAdvice
  if (trouble.kind === "note" && course.goal.kind === "chord" && trouble.wrong == null)
    return c.checkNotes + to + c.andBass
  if (trouble.kind === "note")
    return trouble.wrong == null
      ? c.missed + to + c.onTime
      : c.at +
          transition +
          c.played +
          noteLabel(course, trouble.wrong, notation) +
          c.tryReach +
          to +
          c.withoutStop +
          (turn ? " " + advice : "")
  if (trouble.kind === "together")
    return trouble.ms == null
      ? c.releasedEarly + to + c.prepareTogether
      : c.apart + to + c.msApart + trouble.ms + c.msDiff
  return (
    (trouble.kind === "pause" ? c.pauseAt : c.rushed) +
    transition +
    c.were +
    trouble.ms +
    c.ms +
    trouble.expected +
    c.msExpected +
    advice
  )
}

export function dueLabel(due: number, now: number) {
  const c = t()
  if (due < afterDays(now, 1)) return c.today
  if (due < afterDays(now, 2)) return c.tomorrow
  return new Date(due).toLocaleDateString(runtimeLocale() === "en" ? "en-US" : "pt-BR", {
    day: "numeric",
    month: "short",
  })
}
