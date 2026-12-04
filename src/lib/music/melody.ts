import type { Hand } from "./fingering"
import { mod12 } from "./notes"

export type Hands = Hand | "both"

/** One note of a piece. Times are in beats (quarter notes) from the start. */
export interface MelodyNote {
  at: number
  dur: number
  midi: number
  hand: Hand
  /** suggested finger, 1 = polegar … 5 = mindinho */
  finger?: number
}

export interface Piece {
  id: string
  title: string
  /** who wrote it / where it comes from */
  credit?: string
  /** one friendly sentence */
  about?: string
  bpm: number
  /** beats (quarter notes) per bar: 4 = marcha, 3 = valsa */
  meter: number
  notes: MelodyNote[]
  /** when this is a piece cut out of a longer one: the bar it starts on (0 = first) */
  firstBar?: number
}

/** Everything that starts at the same moment: what the learner presses together. */
export interface MelodyStep {
  at: number
  notes: MelodyNote[]
}

const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const GRID = 48 // onsets snap to 1/48 of a beat: covers 16ths, 32nds and triplets

const snap = (beats: number) => Math.round(beats * GRID) / GRID

/** "C4", "F#3", "Bb2" → MIDI number (C4 = 60). */
export function parsePitch(s: string): number {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(s)
  if (!m) throw new Error(`Nota inválida: ${s}`)
  return (Number(m[3]) + 1) * 12 + LETTER_PC[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0)
}

function parseBeats(s: string | undefined): number {
  if (!s) return 1
  if (s.includes("/")) {
    const [a, b] = s.split("/").map(Number)
    return a / b
  }
  return Number(s)
}

/**
 * One hand's line written as text. Tokens are split by spaces and "|" marks bars (ignored).
 *   E4            one beat
 *   E4:2          two beats · E4:0.5 half a beat · E4:1/3 a triplet
 *   E4/3          played with finger 3
 *   C3+E3+G3/531:4   a chord with fingers 5, 3 and 1, held for four beats
 *   r:2           two beats of rest
 */
export function parseLine(text: string, hand: Hand): MelodyNote[] {
  const out: MelodyNote[] = []
  let at = 0
  for (const tok of text.trim().split(/\s+/)) {
    if (!tok || tok === "|") continue
    const [head, durText] = tok.split(":")
    const beats = parseBeats(durText)
    if (head !== "r") {
      const [pitches, fingerText] = head.split("/")
      pitches.split("+").forEach((p, i) =>
        out.push({
          at: snap(at),
          dur: beats,
          midi: parsePitch(p),
          hand,
          finger: fingerText ? Number(fingerText[i]) : undefined,
        })
      )
    }
    at += beats
  }
  return out
}

export function piece(def: Omit<Piece, "notes"> & { right?: string; left?: string }): Piece {
  const { right, left, ...rest } = def
  const notes = [...(right ? parseLine(right, "right") : []), ...(left ? parseLine(left, "left") : [])]
  return { ...rest, notes: notes.sort((a, b) => a.at - b.at || a.midi - b.midi) }
}

/** Groups the notes of the chosen hand(s) by onset. */
export function melodySteps(notes: MelodyNote[], hands: Hands): MelodyStep[] {
  const map = new Map<number, MelodyNote[]>()
  for (const n of notes) {
    if (hands !== "both" && n.hand !== hands) continue
    const k = Math.round(n.at * GRID)
    const list = map.get(k) ?? []
    if (!list.some((x) => x.midi === n.midi)) list.push(n)
    map.set(k, list)
  }
  return [...map]
    .sort((a, b) => a[0] - b[0])
    .map(([k, list]) => ({ at: k / GRID, notes: list.sort((a, b) => a.midi - b.midi) }))
}

export const pieceLength = (notes: MelodyNote[]) => notes.reduce((end, n) => Math.max(end, n.at + n.dur), 0)

export const hasHand = (notes: MelodyNote[], hand: Hand) => notes.some((n) => n.hand === hand)

/** Keyboard zoom that fits the notes: whole octaves, at least C3–C6. */
export function focusRangeFor(notes: MelodyNote[]): [number, number] {
  if (!notes.length) return [48, 84]
  const lo = Math.min(...notes.map((n) => n.midi))
  const hi = Math.max(...notes.map((n) => n.midi))
  return [Math.min(48, lo - mod12(lo)), Math.max(84, hi + ((12 - mod12(hi)) % 12))]
}

/**
 * Moves a piece by whole octaves so it fits the keyboard, then folds any
 * leftover note into range. Keeps the shape of the melody whenever possible.
 */
export function fitToRange(notes: MelodyNote[], [lo, hi]: [number, number]): MelodyNote[] {
  if (!notes.length) return notes
  const outside = (shift: number) => notes.filter((n) => n.midi + shift < lo || n.midi + shift > hi).length
  let best = 0
  for (const s of [12, -12, 24, -24]) if (outside(s) < outside(best)) best = s
  if (best === 0 && outside(0) === 0) return notes
  return notes.map((n) => {
    let m = n.midi + best
    while (m < lo) m += 12
    while (m > hi) m -= 12
    return { ...n, midi: m }
  })
}

/** The tune: the highest note at each onset. */
function topLine(notes: MelodyNote[]): MelodyNote[] {
  const byAt = new Map<number, MelodyNote>()
  for (const n of notes) {
    const cur = byAt.get(n.at)
    if (!cur || n.midi > cur.midi) byAt.set(n.at, n)
  }
  return [...byAt.values()].sort((a, b) => a.at - b.at)
}

/**
 * Where a known motif starts. `steps` are semitones from its first note
 * (Fá, Lá, Si = [4, 6]). Looks at the right hand's tune first, then at the top of everything.
 */
export function findMotif(notes: MelodyNote[], steps: number[], within = 64): MelodyNote | null {
  for (const line of [topLine(notes.filter((n) => n.hand === "right")), topLine(notes)]) {
    for (let i = 0; i < within && i + steps.length < line.length; i++)
      if (steps.every((s, k) => line[i + 1 + k].midi - line[i].midi === s)) return line[i]
  }
  return null
}

/**
 * Lines an imported piece up with what a lesson taught: moves it so the motif starts
 * on `midi` (same key, same octave) and drops the bars before the motif.
 * With a keyboard range, a hand that would fall off the keyboard moves by an octave instead.
 * Tries the whole motif, then just its first three notes.
 */
export function alignToMotif(p: Piece, motif: { midi: number; steps: number[] }, range?: [number, number]) {
  const hit = findMotif(p.notes, motif.steps) ?? (motif.steps.length > 2 ? findMotif(p.notes, motif.steps.slice(0, 2)) : null)
  if (!hit) return { piece: p, found: false, moved: 0 }
  const exact = motif.midi - hit.midi
  // each hand keeps the exact octave, unless an octave up or down keeps more of it on the keyboard
  const shiftFor = (hand: Hand) => {
    if (!range) return exact
    const mine = p.notes.filter((n) => n.hand === hand)
    const outside = (m: number) => mine.filter((n) => n.midi + m < range[0] || n.midi + m > range[1]).length
    let best = exact
    for (const m of [exact + 12, exact - 12, exact + 24, exact - 24]) if (outside(m) < outside(best)) best = m
    return best
  }
  const shift = { right: shiftFor("right"), left: shiftFor("left") }
  const moved = shift[hit.hand]
  const from = Math.floor(hit.at / p.meter + 1e-6) * p.meter
  const notes = p.notes
    .filter((n) => n.at >= from - 1e-6)
    .map((n) => ({ ...n, at: n.at - from, midi: n.midi + shift[n.hand] }))
  return { piece: { ...p, notes }, found: true, moved }
}

/** Bars [from, to) of a piece (counted from 0), starting at beat 0. */
export function sliceBars(p: Piece, from: number, to: number): Piece {
  const a = from * p.meter
  const b = to * p.meter
  const notes = p.notes
    .filter((n) => n.at >= a - 1e-6 && n.at < b - 1e-6)
    .map((n) => ({ ...n, at: n.at - a, dur: Math.min(n.dur, b - n.at) }))
  return { ...p, notes, firstBar: (p.firstBar ?? 0) + from }
}
