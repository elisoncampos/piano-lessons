import { fingerHand } from "./auto-fingering"
import { chordHands, isCrossing, scaleFingering, type Hand } from "./fingering"
import type { MelodyNote } from "./melody"
import { scaleRun, type BuiltScale } from "./scales"

/** A finger to play now, already sounding, or just resting above a key. */
export interface TutorNote {
  hand: Hand
  midi: number
  finger: number
  state?: "down" | "rest"
  /** Playback onset distinguishes successive attacks on the same key. */
  onset?: number
  /** A coming thumb pass is motion guidance, not a second playable note. */
  passTo?: { midi: number; finger: number }
}

export function thumbPass(from: TutorNote, midi: number, finger: number | undefined) {
  if (!finger || (from.finger !== 1 && finger !== 1) || Math.abs(from.midi - midi) > 4) return
  if (isCrossing(from.midi, midi, from.finger, finger, from.hand)) return { midi, finger }
}

export function position(hand: Hand, notes: number[], fingers: number[]): TutorNote[] {
  return notes.map((midi, i) => ({ hand, midi, finger: fingers[i] }))
}

export function chordTutor(notes: number[], hand: Hand = "right"): TutorNote[] {
  if (notes.length < 2) return []
  const plan = chordHands(notes, hand)
  return (["left", "right"] as const).flatMap((h) => {
    const part = plan[h]
    return part ? position(h, part.notes, part.fingers) : []
  })
}

export function melodyTutor(notes: MelodyNote[], offset = 0, playing = false, next: MelodyNote[] = []): TutorNote[] {
  const targets: TutorNote[] = []
  for (const { midi, hand, finger, at, dur } of notes) {
    if (!finger) continue
    const target: TutorNote = { midi: midi + offset, hand, finger }
    if (playing) {
      target.state = "down"
      target.onset = at
    }
    // Each hand can cross independently, even when both play the same beat.
    const following = next.filter((n) => n.hand === hand)
    if (
      following.length === 1 &&
      following[0].at <= at + dur + 1e-6 &&
      notes.filter((n) => n.hand === hand).length === 1
    ) {
      const pass = thumbPass(target, following[0].midi + offset, following[0].finger)
      if (pass) target.passTo = pass
    }
    targets.push(target)
  }
  return targets
}

/** Keep a sustained part under the resting hand, without asking for another attack. */
export function sustainedFingers(notes: MelodyNote[], targets: TutorNote[], at: number, offset: number) {
  const busy = new Set(targets.map((t) => t.hand))
  const resting = notes.filter((n) => !busy.has(n.hand) && n.at < at - 1e-6 && n.at + n.dur > at + 1e-6)
  return melodyTutor(resting, offset).map((n): TutorNote => ({ ...n, state: "rest" }))
}

/** For scales without a published pattern, use the MIDI fingering engine on the ascent. */
export function suggestedFingers(scale: BuiltScale, hand: Hand, octaves = 1) {
  const standard = scaleFingering(scale.rootPc, scale.type.id, hand, octaves)
  if (standard) return standard
  const notes: MelodyNote[] = scaleRun(scale.type, "up", octaves).map((off, at) => ({
    midi: 60 + scale.rootPc + off,
    hand,
    at,
    dur: 1,
  }))
  fingerHand(notes, hand, 100)
  return notes.map((n) => n.finger!)
}

/** Keep the other fingers over their own keys until the next change of position. */
export function scaleTutor(
  hand: Hand,
  start: number,
  run: number[],
  fingers: number[],
  index: number
): TutorNote[] {
  if (!fingers[index]) return []
  const targets: TutorNote[] = [{ hand, midi: start + run[index], finger: fingers[index] }]
  const pass = thumbPass(targets[0], start + run[index + 1], fingers[index + 1])
  if (pass) targets[0].passTo = pass
  for (const dir of [1, -1]) {
    for (let i = index + dir; i >= 0 && i < run.length; i += dir) {
      const prev = i - dir
      if (isCrossing(run[prev], run[i], fingers[prev], fingers[i], hand)) break
      if (targets.some((t) => t.finger === fingers[i])) break
      targets.push({ hand, midi: start + run[i], finger: fingers[i], state: "rest" })
    }
  }
  return targets
}
