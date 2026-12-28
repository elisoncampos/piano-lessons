import { midiLabel, mod12, type Notation } from "@/lib/music/notes"
import type { Trouble } from "@/lib/teacher/assessment"
import type { Course, Window } from "@/lib/teacher/course"
import { afterDays } from "@/lib/teacher/plan"

export const handLabel = { right: "Mão direita", left: "Mão esquerda", both: "Duas mãos" }
export const goalLabel = { song: "Música", scale: "Escala", chord: "Acorde" }
export const noteLabel = (course: Course, midi: number, notation: Notation) =>
  midiLabel(midi, notation, course.spelling[mod12(midi)])

export function windowLabel(course: Course, { from, to }: Window) {
  if (course.goal.kind === "chord") {
    if (from === course.steps.length - 1) return "Acorde em bloco"
    return to === course.steps.length ? "Arpejo e acorde" : "Arpejo"
  }
  if (course.goal.kind === "scale") {
    if (!from && to === course.steps.length) return "Subida e descida"
    const middle = Math.floor(course.steps.length / 2)
    return to <= middle + 1 ? "Subida" : from >= middle ? "Descida" : "Mudança de direção"
  }
  const bar = (i: number) => 1 + Math.floor(course.steps[i].at / course.meter)
  return bar(from) === bar(to - 1) ? "Compasso " + bar(from) : "Compassos " + bar(from) + " a " + bar(to - 1)
}

export function feedback(course: Course, t: Trouble, notation: Notation) {
  const step = (i: number) =>
    course.steps[i]?.notes.map((n) => noteLabel(course, n.midi + (t.offset ?? 0), notation)).join(" + ")
  const to = step(t.index)
  const transition = t.index ? step(t.index - 1) + " → " + to : to
  const turn = course.targets.crossing?.includes(t.index)
  const advice = turn ? "Observe a passagem do polegar na demonstração lenta." : "Ouça o trecho e mantenha o pulso."
  if (t.kind === "note" && course.goal.kind === "chord" && t.wrong == null)
    return "Confira as notas de " + to + " e a posição do baixo. Prepare o acorde antes de tocar."
  if (t.kind === "note")
    return t.wrong == null
      ? "Faltou tocar " + to + " no tempo. Retome o trecho um pouco antes."
      : "Em " +
          transition +
          ", você tocou " +
          noteLabel(course, t.wrong, notation) +
          ". Tente chegar em " +
          to +
          " sem parar." +
          (turn ? " " + advice : "")
  if (t.kind === "together")
    return t.ms == null
      ? "Você soltou uma tecla antes de completar " + to + ". Prepare os dedos e toque todas as notas juntas."
      : "As notas de " + to + " saíram com " + t.ms + " ms de diferença. Prepare as teclas antes de tocar juntas."
  return (
    (t.kind === "pause" ? "Pausa em " : "Você acelerou em ") +
    transition +
    ". Foram " +
    t.ms +
    " ms. Pelo seu andamento, seriam cerca de " +
    t.expected +
    " ms. " +
    advice
  )
}

export function dueLabel(due: number, now: number) {
  if (due < afterDays(now, 1)) return "Hoje"
  if (due < afterDays(now, 2)) return "Amanhã"
  return new Date(due).toLocaleDateString("pt-BR", { day: "numeric", month: "short" })
}
