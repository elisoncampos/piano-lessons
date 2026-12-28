import { buildChord, chordSymbol, bassToneForInversion, voicing, type ChordStyle } from "@/lib/music/chords"
import { handStart, runFingering, type Hand } from "@/lib/music/fingering"
import {
  fitToRange,
  melodySteps,
  type Hands,
  type MelodyNote,
  type MelodyStep,
  type Piece,
} from "@/lib/music/melody"
import { formatNote, type Notation, type Spelled } from "@/lib/music/notes"
import { buildScale, scaleRun } from "@/lib/music/scales"
import { chordTutor, suggestedFingers, thumbPass } from "@/lib/music/tutor"

export type Goal =
  | { kind: "song"; id: string; hands: Hands }
  | { kind: "scale"; root: number; type: string; hands: Hand }
  | { kind: "chord"; root: number; type: string; hands: Hand; inversion: number }

export function goalKey(goal: Goal) {
  const id =
    goal.kind === "song" ? goal.id : [goal.root, goal.type, goal.kind === "chord" ? goal.inversion : 0].join(":")
  return [goal.kind, id, goal.hands].join(":")
}

export const skills = {
  notes: "Localização das notas",
  rhythm: "Regularidade rítmica",
  crossing: "Troca de posição",
  chord: "Notas simultâneas",
  hands: "Coordenação das mãos",
  memory: "Tocar de memória",
  full: "Execução completa",
}
export type Skill = keyof typeof skills
export interface Course {
  goal: Goal
  title: string
  hands: Hands
  bpm: number
  meter: number
  steps: MelodyStep[]
  spelling: Record<number, Spelled>
  // Each index is an onset, even if it contains several simultaneous notes.
  targets: Partial<Record<Skill, number[]>>
}

function indexSkills(steps: MelodyStep[]): Course["targets"] {
  const targets: Course["targets"] = { notes: [0] }
  const last = new Map<Hand, MelodyNote>()
  let previous: Hand | undefined
  steps.forEach(({ notes }, i) => {
    const hands = new Set(notes.map((n) => n.hand))
    if (hands.size > 1 || (previous && !hands.has(previous))) (targets.hands ??= []).push(i)
    if (notes.length > hands.size) (targets.chord ??= []).push(i)
    for (const n of notes) {
      const prev = last.get(n.hand)
      if (prev?.finger && prev.at < n.at && thumbPass({ ...prev, finger: prev.finger }, n.midi, n.finger)) {
        ;(targets.crossing ??= []).push(i)
      }
      last.set(n.hand, n)
    }
    previous = hands.size === 1 ? notes[0].hand : undefined
  })
  if (steps.length >= 4) targets.rhythm = [1]
  targets.memory = [0]
  targets.full = [0]
  return targets
}

export function buildCourse(
  goal: Goal,
  piece: Piece | undefined,
  range: [number, number],
  notation: Notation,
  style: ChordStyle
): Course | null {
  let title: string
  let notes: MelodyNote[]
  let bpm = 76
  let meter = 4
  const spelling: Record<number, Spelled> = {}
  if (goal.kind === "song") {
    if (!piece || piece.id !== goal.id) return null
    title = piece.title
    bpm = piece.bpm
    meter = piece.meter
    notes = piece.notes.filter((n) => goal.hands === "both" || n.hand === goal.hands)
  } else if (goal.kind === "scale") {
    const scale = buildScale(goal.root, goal.type)
    title = formatNote(scale.root, notation) + " " + scale.type.suffix
    for (const n of scale.notes) spelling[n.pc] = n.spelled
    const start = handStart(goal.root, goal.hands)
    const fingers = runFingering(suggestedFingers(scale, goal.hands), "updown")!
    notes = scaleRun(scale.type, "updown").map((offset, at) => ({
      midi: start + offset,
      hand: goal.hands,
      at,
      dur: 1,
      finger: fingers[at],
    }))
  } else {
    const chord = buildChord(goal.root, goal.type)
    title = chordSymbol(chord, style, notation, bassToneForInversion(chord, goal.inversion).spelled)
    for (const n of chord.tones) spelling[n.pc] = n.spelled
    const shape = chordTutor(voicing(chord, goal.inversion, goal.hands === "left" ? 48 : 60), goal.hands)
    // Learn the voicing as an arpeggio, then play it as a block.
    notes = [
      ...shape.map((n, at) => ({ ...n, at, dur: 1 })),
      ...shape.map((n) => ({ ...n, at: shape.length, dur: 2 })),
    ]
  }
  if (!notes.length) return null
  const fitted = fitToRange(notes, range)
  const hands = fitted.every((n) => n.hand === fitted[0].hand) ? fitted[0].hand : "both"
  const steps = melodySteps(fitted, "both")
  return { goal, title, bpm, meter, hands, steps, spelling, targets: indexSkills(steps) }
}

export interface Window {
  from: number
  to: number // exclusive
}

export function around(course: Course, at: number, radius = 2): Window {
  return { from: Math.max(0, at - radius), to: Math.min(course.steps.length, at + radius + 1) }
}

/** Use short phrases and avoid leaving a final isolated note. */
export function phrase(course: Course, cursor: number): Window {
  const { steps, meter } = course
  if (course.goal.kind !== "song") return { from: 0, to: steps.length }
  const from = steps[cursor] ? cursor : 0
  let to = from + 6
  while (to < Math.min(from + 12, steps.length) && steps[to].at % meter !== 0) to++
  if (steps.length - to < 3) to = steps.length
  return { from, to }
}

export function clip(course: Course, window: Window) {
  const end = course.steps[window.to]?.at ?? Infinity
  const start = course.steps[window.from].at
  return course.steps.slice(window.from, window.to).map(({ at, notes }) => ({
    at: at - start,
    notes: notes.map((n) => ({ ...n, at: at - start, dur: Math.min(n.dur, end - at) })),
  }))
}
