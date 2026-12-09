import { chordFingering, type Hand } from "./fingering"
import type { MelodyNote, Piece } from "./melody"
import { isBlack } from "./notes"

/*
 * Suggested fingers for music that comes without them (MIDI files).
 *
 * Every way of fingering a hand's part gets a cost, the way a teacher weighs it:
 * stretching the hand, the thumb on a black key, passing the thumb under, moving
 * the whole hand. The cheapest way through the whole part wins, so the hand changes
 * position where it costs least: a thumb passing in a run, or a rest before a leap.
 *
 * The rules and spans come from Parncutt, Sloboda, Clarke, Raekallio & Desain (1997),
 * "An ergonomic model of keyboard fingering for melodic fragments". That model is for
 * fluent pianists; tuned against the fingerings written for this app's songs, it also
 * keeps the hand in a five-finger position while the tune stays inside one, uses the
 * fourth and fifth fingers freely, and keeps the thumb off black keys. Repeated notes,
 * rests, held notes and chords are additions too.
 */

/**
 * How far apart two fingers of the right hand play, in semitones from the key of the
 * lower-numbered finger to the key of the higher one: SPANS[lo][hi] =
 * [minPrac, minComf, minRel, maxRel, maxComf, maxPrac]. Between minRel and maxRel the
 * hand is at rest; past minComf or maxComf it stretches; past minPrac it can't.
 */
const SPAN_TABLE: Record<string, number[]> = {
  "12": [-5, -3, 1, 5, 8, 10],
  "13": [-4, -2, 3, 7, 10, 12],
  "14": [-3, -1, 5, 9, 12, 14],
  "15": [-1, 1, 7, 10, 13, 15],
  "23": [1, 1, 1, 2, 3, 5],
  "24": [1, 1, 3, 4, 5, 7],
  "25": [2, 2, 5, 6, 8, 10],
  "34": [1, 1, 1, 2, 2, 4],
  "35": [1, 1, 3, 4, 5, 7],
  "45": [1, 1, 1, 2, 3, 5],
}
const SPANS: number[][][] = Array.from({ length: 6 }, () => [])
for (const [pair, span] of Object.entries(SPAN_TABLE))
  SPANS[Number(pair[0])][Number(pair[1])] = span

/** Using the fourth or fifth finger. */
const WEAK = 0.5
/** The thumb on a black key: beginners are taught to avoid it. */
const THUMB_ON_BLACK = 15
/** Per white key the hand moves between two notes: keeps it in place while the tune allows. */
const DRIFT = 1.5
/** Per semitone two fingers cross the wrong way (2 over 3): a hand can't. */
const CROSS = 10
/** The same finger on another key without a rest: the hand has to jump. */
const SAME = 30
/** …unless the first note is long: lifting the finger is easy then. */
const SAME_SLOW = 3
/** A chord fingered other than the usual way (5-3-1, 1-3-5…). */
const ODD_CHORD = 1
/** Moving with a held key: that finger is busy. */
const BUSY = 8
/** After a rest, or between slow notes, the hand moves easily: moving counts this much. */
const RELAX = 0.3
/** Seconds of silence that give the hand time to move. */
const REST = 0.25
/** Notes this far apart (seconds) give the hand time to move. */
const SLOW = 0.9
/** Repeated notes closer than this (seconds) are easier changing fingers. */
const FAST = 0.2
/** A note still held this long (beats) after the next starts keeps its finger busy. */
const HELD = 0.25

/** A key and the finger on it. Left-hand pitches are mirrored (negated) so both hands follow the same rules. */
interface Press {
  p: number
  black: boolean
  f: number
}

interface Moment {
  notes: MelodyNote[]
  /** the distinct keys, rising (in mirrored pitch) */
  keys: { p: number; black: boolean }[]
  at: number
  /** when the last of its notes lets go, in beats */
  end: number
  /** fingers for keys, one list per way of playing them */
  options: number[][]
}

const WHITE_STEP = [0, 0.5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6]
/** Where the thumb sits, counted in white keys, when finger f plays this key (mirrored for the left hand). */
function thumbAt(p: number, f: number, mirror: number) {
  const midi = mirror * p
  return (
    mirror * (Math.floor(midi / 12) * 7 + WHITE_STEP[((midi % 12) + 12) % 12]) -
    (f - 1)
  )
}

/** Every way to put k fingers on k rising keys: fingers rise with the keys. */
function fingerSets(k: number): number[][] {
  const out: number[][] = []
  const walk = (from: number, acc: number[]) => {
    if (acc.length === k) return void out.push(acc)
    for (let f = from; f <= 5; f++) walk(f + 1, [...acc, f])
  }
  walk(1, [])
  return out
}
const SETS = [1, 2, 3, 4, 5].map(fingerSets)

/** Stretch and span rules (Parncutt 1–3) for fingers lo < hi, the hi finger's key s semitones above lo's. */
function stretch(lo: number, hi: number, s: number) {
  const [minPrac, minComf, minRel, maxRel, maxComf] = SPANS[lo][hi]
  return (
    2 * Math.max(0, s - maxComf, minComf - s) +
    (lo === 1 ? 1 : 2) * Math.max(0, s - maxRel, minRel - s) +
    CROSS * Math.max(0, minPrac - s)
  )
}

/** Going from one key to the next. */
function step(
  a: Press,
  b: Press,
  time: { fast: boolean; slow: boolean; held: boolean }
) {
  if (a.p === b.p)
    return a.f === b.f ? (time.fast ? 2 : 0) : time.fast ? 0.5 : 2
  if (a.f === b.f)
    return (
      (time.slow ? SAME_SLOW : SAME) +
      Math.abs(b.p - a.p) / 2 +
      (time.held ? BUSY : 0)
    )
  const lo = a.f < b.f ? a : b
  const hi = a.f < b.f ? b : a
  let c = stretch(lo.f, hi.f, hi.p - lo.p)
  // thumb passing under, or a finger crossing over it: easiest from a black key onto a white one
  if (lo.f === 1 && hi.p < lo.p)
    c += lo.black === hi.black ? 1 : lo.black ? 3 : 0
  if (lo.f === 3 && hi.f === 4 && !lo.black && hi.black) c += 1
  // thumb and pinky on a black key next to a white one
  if (b.black && !a.black && (b.f === 1 || b.f === 5)) c += 2
  if (a.black && !b.black && (a.f === 1 || a.f === 5)) c += 2
  return c
}

/** Three keys in a row: did the hand have to move to reach the third? (Parncutt 4, 5 and 7) */
function turn(a: Press, b: Press, c: Press, held: boolean) {
  let cost = 0
  if (a.f !== c.f) {
    const lo = a.f < c.f ? a : c
    const hi = a.f < c.f ? c : a
    const s = hi.p - lo.p
    const [minPrac, minComf, , , maxComf, maxPrac] = SPANS[lo.f][hi.f]
    const size = Math.max(0, s - maxComf, minComf - s)
    if (size > 0) {
      const full =
        b.f === 1 &&
        (b.p - a.p) * (b.p - c.p) < 0 &&
        (s > maxPrac || s < minPrac)
      cost += (full ? 2 : 1) + size
    }
  } else if (a.p !== c.p) cost += 1 + Math.abs(c.p - a.p) + (held ? BUSY : 0)
  // 3, 4 and 5 in a row, in any order
  if (
    a.f >= 3 &&
    b.f >= 3 &&
    c.f >= 3 &&
    a.f !== b.f &&
    b.f !== c.f &&
    a.f !== c.f
  )
    cost += 1
  return cost
}

/** What playing one moment costs by itself: weak fingers, thumb on black, and the stretch of a chord. */
function shape(m: Moment, fingers: number[]) {
  let c = 0
  fingers.forEach((f, i) => {
    if (f >= 4) c += WEAK
    if (f === 1 && m.keys[i].black) c += THUMB_ON_BLACK
    if (i > 0) c += stretch(fingers[i - 1], f, m.keys[i].p - m.keys[i - 1].p)
  })
  return c
}

/**
 * Sets `finger` on a hand's notes (all of one hand), choosing the cheapest fingering
 * for the whole part. Moments with more than five keys at once are left without.
 */
export function fingerHand(notes: MelodyNote[], hand: Hand, bpm: number) {
  const sec = 60 / bpm
  const mirror = hand === "left" ? -1 : 1
  const byAt = new Map<number, MelodyNote[]>()
  for (const n of notes) byAt.set(n.at, [...(byAt.get(n.at) ?? []), n])

  const moments: Moment[] = []
  for (const [at, group] of [...byAt].sort((a, b) => a[0] - b[0])) {
    const ps = [...new Set(group.map((n) => mirror * n.midi))].sort(
      (a, b) => a - b
    )
    if (ps.length > 5) continue
    moments.push({
      notes: group,
      keys: ps.map((p) => ({ p, black: isBlack(mirror * p) })),
      at,
      end: Math.max(...group.map((n) => n.at + n.dur)),
      options: SETS[ps.length - 1],
    })
  }
  const count = moments.length
  if (!count) return

  // moments are linked by their top key (the right hand's tune, the left hand's bass)
  const press = moments.map((m) =>
    m.options.map((fs): Press => ({
      ...m.keys[m.keys.length - 1],
      f: fs[fs.length - 1],
    }))
  )
  // where the hand sits for each way of playing a moment
  const where = moments.map((m) =>
    m.options.map(
      (fs) =>
        fs.reduce((sum, f, k) => sum + thumbAt(m.keys[k].p, f, mirror), 0) /
        fs.length
    )
  )
  const alone = moments.map((m) => {
    const usual =
      m.keys.length > 1
        ? chordFingering(
            m.keys.map((k) => mirror * k.p),
            hand
          )?.join()
        : null
    const asWritten = (fs: number[]) =>
      (hand === "left" ? [...fs].reverse() : fs).join()
    return m.options.map(
      (fs) => shape(m, fs) + (usual && asWritten(fs) !== usual ? ODD_CHORD : 0)
    )
  })
  const chord = moments.map((m) => m.keys.length > 1)
  // time to move the hand before moment i: a rest lets it lift, slow notes give it time
  const rested = moments.map(
    (m, i) => i > 0 && (m.at - moments[i - 1].end) * sec >= REST
  )
  const slow = moments.map(
    (m, i) => i > 0 && (m.at - moments[i - 1].at) * sec >= SLOW
  )
  const fast = moments.map(
    (m, i) => i > 0 && (m.at - moments[i - 1].at) * sec < FAST
  )
  const heldOver = (i: number, j: number) =>
    moments[i].end - moments[j].at > HELD

  /** Moment i-1 played with option x, then moment i with option y. */
  const link = (i: number, x: number, y: number) => {
    const [a, b] = [press[i - 1][x], press[i][y]]
    // changing fingers on a repeated key doesn't move the hand
    const drift =
      !chord[i - 1] && !chord[i] && a.p === b.p
        ? 0
        : DRIFT * Math.abs(where[i][y] - where[i - 1][x])
    // after a rest, or to and from a chord, the hand lifts and moves as a whole: only where it lands counts
    if (rested[i] || chord[i - 1] || chord[i]) return drift * RELAX
    const c =
      drift +
      step(a, b, { fast: fast[i], slow: slow[i], held: heldOver(i - 1, i) })
    return slow[i] ? c * RELAX : c
  }
  /** Moments i-2, i-1 and i played with options w, x and y. */
  const move = (i: number, w: number, x: number, y: number) => {
    if (chord[i - 2] || chord[i - 1] || chord[i] || rested[i] || rested[i - 1])
      return 0
    const c = turn(
      press[i - 2][w],
      press[i - 1][x],
      press[i][y],
      heldOver(i - 2, i)
    )
    return slow[i] || slow[i - 1] ? c * RELAX : c
  }

  const choice = new Array<number>(count).fill(0)
  if (count === 1) {
    choice[0] = alone[0].indexOf(Math.min(...alone[0]))
  } else {
    // cost[x][y]: the cheapest way through moment i, ending with options x (moment i-1) then y (moment i)
    let cost = moments[0].options.map((_, x) =>
      moments[1].options.map(
        (_, y) => alone[0][x] + alone[1][y] + link(1, x, y)
      )
    )
    const back: number[][][] = []
    for (let i = 2; i < count; i++) {
      const next: number[][] = []
      const from: number[][] = []
      for (let x = 0; x < moments[i - 1].options.length; x++) {
        next.push([])
        from.push([])
        for (let y = 0; y < moments[i].options.length; y++) {
          let best = Infinity
          let bw = 0
          for (let w = 0; w < moments[i - 2].options.length; w++) {
            const v = cost[w][x] + move(i, w, x, y)
            if (v < best) [best, bw] = [v, w]
          }
          next[x].push(best + alone[i][y] + link(i, x, y))
          from[x].push(bw)
        }
      }
      cost = next
      back[i] = from
    }
    let best = Infinity
    cost.forEach((row, x) =>
      row.forEach((v, y) => {
        if (v < best) [best, choice[count - 2], choice[count - 1]] = [v, x, y]
      })
    )
    for (let i = count - 1; i >= 2; i--)
      choice[i - 2] = back[i][choice[i - 1]][choice[i]]
  }

  moments.forEach((m, i) => {
    const fingers = m.options[choice[i]]
    for (const n of m.notes)
      n.finger = fingers[m.keys.findIndex((k) => k.p === mirror * n.midi)]
  })
}

/** The piece with fingers for each hand that has none written. */
export function withFingers(piece: Piece): Piece {
  const notes = piece.notes.map((n) => ({ ...n }))
  for (const hand of ["right", "left"] as const) {
    const mine = notes.filter((n) => n.hand === hand)
    if (mine.length && !mine.some((n) => n.finger))
      fingerHand(mine, hand, piece.bpm)
  }
  return { ...piece, notes }
}
