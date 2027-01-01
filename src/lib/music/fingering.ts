import { runtimeLocale } from "@/i18n/runtime"
import { mod12 } from "./notes"

export type Hand = "right" | "left"

const FINGER_NAMES_PT: Record<number, string> = {
  1: "polegar",
  2: "indicador",
  3: "médio",
  4: "anelar",
  5: "mindinho",
}

const FINGER_NAMES_EN: Record<number, string> = {
  1: "thumb",
  2: "index",
  3: "middle",
  4: "ring",
  5: "pinky",
}

/** Localized finger names. */
export function fingerName(finger: number, locale?: "pt-BR" | "en") {
  const table = (locale ?? runtimeLocale()) === "en" ? FINGER_NAMES_EN : FINGER_NAMES_PT
  return table[finger] ?? String(finger)
}

/** Prefer fingerName() for new code; Proxy keeps existing indexed reads locale-aware. */
export const FINGER_NAMES: Record<number, string> = new Proxy(FINGER_NAMES_PT, {
  get(target, prop) {
    if (typeof prop === "string" && /^\d+$/.test(prop)) return fingerName(Number(prop))
    return Reflect.get(target, prop)
  },
})

const HAND_NAMES_PT: Record<Hand, string> = { right: "Mão direita", left: "Mão esquerda" }
const HAND_NAMES_EN: Record<Hand, string> = { right: "Right hand", left: "Left hand" }

export function handName(hand: Hand, locale?: "pt-BR" | "en") {
  return (locale ?? runtimeLocale()) === "en" ? HAND_NAMES_EN[hand] : HAND_NAMES_PT[hand]
}

export const HAND_NAMES: Record<Hand, string> = new Proxy(HAND_NAMES_PT, {
  get(_target, prop) {
    if (prop === "right" || prop === "left") return handName(prop)
    return Reflect.get(HAND_NAMES_PT, prop)
  },
})

/** Where a scale starting on rootPc sits for each hand: right around middle C, left an octave below. */
export function handStart(rootPc: number, hand: Hand) {
  return 60 + rootPc - (rootPc > 6 ? 12 : 0) - (hand === "left" ? 12 : 0)
}

// Standard one-octave fingerings (ascending, 8 notes), by tonic pitch class.
// Same patterns used by conservatories (ABRSM, Hanon); minor covers natural, harmonic and melodic.
const W = [1, 2, 3, 1, 2, 3, 4, 5]
const WL = [5, 4, 3, 2, 1, 3, 2, 1]

const MAJOR: Record<Hand, Record<number, number[]>> = {
  right: {
    0: W, 7: W, 2: W, 9: W, 4: W, 11: W,
    5: [1, 2, 3, 4, 1, 2, 3, 4],
    6: [2, 3, 4, 1, 2, 3, 1, 2],
    1: [2, 3, 1, 2, 3, 4, 1, 2],
    8: [3, 4, 1, 2, 3, 1, 2, 3],
    3: [3, 1, 2, 3, 4, 1, 2, 3],
    10: [4, 1, 2, 3, 1, 2, 3, 4],
  },
  left: {
    0: WL, 7: WL, 2: WL, 9: WL, 4: WL, 5: WL,
    11: [4, 3, 2, 1, 4, 3, 2, 1],
    6: [4, 3, 2, 1, 3, 2, 1, 4],
    1: [3, 2, 1, 4, 3, 2, 1, 3],
    8: [3, 2, 1, 4, 3, 2, 1, 3],
    3: [3, 2, 1, 4, 3, 2, 1, 3],
    10: [3, 2, 1, 4, 3, 2, 1, 3],
  },
}

const MINOR: Record<Hand, Record<number, number[]>> = {
  right: {
    9: W, 4: W, 0: W, 7: W, 2: W, 11: W,
    5: [1, 2, 3, 4, 1, 2, 3, 4],
    6: [3, 4, 1, 2, 3, 1, 2, 3],
    1: [3, 4, 1, 2, 3, 1, 2, 3],
    8: [3, 4, 1, 2, 3, 1, 2, 3],
    3: [3, 1, 2, 3, 4, 1, 2, 3],
    10: [4, 1, 2, 3, 1, 2, 3, 4],
  },
  left: {
    9: WL, 4: WL, 0: WL, 7: WL, 2: WL, 5: WL,
    11: [4, 3, 2, 1, 4, 3, 2, 1],
    6: [4, 3, 2, 1, 3, 2, 1, 4],
    1: [3, 2, 1, 4, 3, 2, 1, 3],
    8: [3, 2, 1, 4, 3, 2, 1, 3],
    3: [2, 1, 4, 3, 2, 1, 3, 2],
    10: [2, 1, 3, 2, 1, 4, 3, 2],
  },
}

const FAMILY: Record<string, typeof MAJOR> = {
  major: MAJOR,
  minor: MINOR,
  "harmonic-minor": MINOR,
  "melodic-minor": MINOR,
}

/**
 * Fingering for an ascending scale run of `octaves` octaves (notes = 7 * octaves + 1).
 * Returns null for scales without a standard fingering.
 */
export function scaleFingering(rootPc: number, scaleId: string, hand: Hand, octaves = 1): number[] | null {
  const table = FAMILY[scaleId]?.[hand]?.[mod12(rootPc)]
  if (!table) return null
  const body = table.slice(0, 7)
  const out: number[] = []
  for (let o = 0; o < octaves; o++) {
    // left hand: the octave note in the middle takes the "arrival" finger, then continues
    if (hand === "left" && o > 0) out.push(table[7], ...table.slice(1, 7))
    else out.push(...body)
  }
  out.push(table[7])
  return out
}

/**
 * Where the hand moves to a new position, going up: the thumb passes under (right hand)
 * or a finger crosses over the thumb (left hand). Indexes into the fingering.
 */
export function fingerCrossings(fingers: number[], hand: Hand): number[] {
  const out: number[] = []
  for (let i = 1; i < fingers.length; i++) {
    if (hand === "right" ? fingers[i] === 1 && fingers[i - 1] !== 1 : fingers[i] > fingers[i - 1]) out.push(i)
  }
  return out
}

/** Whether going from one note to the next moves the hand (thumb under / finger over), in either direction. */
export function isCrossing(from: number, to: number, fFrom: number | undefined, fTo: number | undefined, hand: Hand) {
  if (fFrom == null || fTo == null || from === to || fFrom === fTo) return false
  const turn = Math.sign(to - from) * Math.sign(fTo - fFrom)
  return hand === "right" ? turn < 0 : turn > 0
}

/** The ascending fingering cut into hand positions: groups of note indexes played without moving the hand. */
export function fingerGroups(fingers: number[], hand: Hand): number[][] {
  const cuts = [0, ...fingerCrossings(fingers, hand), fingers.length]
  return cuts.slice(1).map((end, k) => Array.from({ length: end - cuts[k] }, (_, i) => cuts[k] + i))
}

/** Other tonics whose scale (same family) uses this exact fingering for this hand. */
export function sameFingering(rootPc: number, scaleId: string, hand: Hand): number[] {
  const table = FAMILY[scaleId]?.[hand]
  const mine = table?.[mod12(rootPc)]
  if (!table || !mine) return []
  return Object.entries(table)
    .filter(([pc, f]) => Number(pc) !== mod12(rootPc) && f.join() === mine.join())
    .map(([pc]) => Number(pc))
}

/** Fingers for a practice run (up / down / up-and-down), built from the ascending fingering. */
export function runFingering(
  up: number[] | null,
  direction: "up" | "down" | "updown"
): number[] | null {
  if (!up) return null
  if (direction === "up") return up
  const down = [...up].reverse()
  if (direction === "down") return down
  return [...up, ...down.slice(1)]
}

/** Suggested fingers for a block chord in close position (notes ascending), or null if one hand can't cover it. */
export function chordFingering(notesIn: number[], hand: Hand): number[] | null {
  const notes = [...notesIn].sort((a, b) => a - b)
  const n = notes.length
  if (n < 2 || n > 5) return null
  const span = notes[n - 1] - notes[0]
  if (span > 12) return null
  const g = notes.slice(1).map((m, i) => m - notes[i])
  const right = hand === "right"
  if (n === 2) {
    const f = span <= 2 ? 2 : span <= 4 ? 3 : span === 5 ? 4 : 5
    return right ? [1, f] : [f, 1]
  }
  if (n === 3) {
    if (right) {
      if (g[0] <= 2) return [1, 2, 5]
      if (g[1] <= 2) return [1, 4, 5]
      if (g[1] >= 5) return [1, 2, 5]
      return [1, 3, 5]
    }
    if (g[0] <= 2) return [5, 4, 1]
    if (g[1] <= 2) return [5, 2, 1]
    if (g[0] >= 5) return [5, 2, 1]
    return [5, 3, 1]
  }
  if (n === 4) {
    if (right) return g[2] <= 2 ? [1, 2, 3, 4] : [1, 2, 3, 5]
    return g[0] <= 2 ? [5, 4, 2, 1] : [5, 3, 2, 1]
  }
  return right ? [1, 2, 3, 4, 5] : [5, 4, 3, 2, 1]
}

export interface HandPlan {
  left?: { notes: number[]; fingers: number[] }
  right?: { notes: number[]; fingers: number[] }
}

/**
 * Prefer one hand, then a left-hand bass. In extended inversions move
 * additional low notes to the left until both hands fit within an octave.
 */
export function chordHands(notesIn: number[], hand: Hand = "right"): HandPlan {
  const notes = [...notesIn].sort((a, b) => a - b)
  const fingers = chordFingering(notes, hand)
  if (fingers) return { [hand]: { notes, fingers } }
  for (let i = 1; i < notes.length; i++) {
    const left = notes.slice(0, i)
    const right = notes.slice(i)
    const lf = left.length === 1 ? [5] : chordFingering(left, "left")
    const rf = right.length === 1 ? [1] : chordFingering(right, "right")
    if (lf && rf) return { left: { notes: left, fingers: lf }, right: { notes: right, fingers: rf } }
  }
  return {}
}
