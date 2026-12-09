import { hasHand, melodySteps, type Hands, type MelodyNote, type Piece } from "@/lib/music/melody"

/**
 * Estimated difficulty in stars, like a rhythm game's rating: how many key
 * presses per second at the written tempo (the busiest stretch counts most),
 * how many keys at once, and how far each hand jumps between presses.
 * About 1.5 for a slow five-finger tune; 5 and up for fast pieces with both hands.
 */
export function starRating(notes: MelodyNote[], hands: Hands, bpm: number): number {
  const steps = melodySteps(notes, hands)
  if (!steps.length) return 0
  const spb = 60 / bpm
  const times = steps.map((s) => s.at * spb)
  const span = Math.max(times[times.length - 1] - times[0], spb)

  // presses per second: the average, and the busiest four seconds
  const avg = steps.length / span
  let peak = 0
  for (let i = 0, j = 0; i < times.length; i++) {
    while (times[i] - times[j] > 4) j++
    peak = Math.max(peak, (i - j + 1) / Math.min(4, Math.max(span, spb)))
  }
  const density = 0.6 * Math.min(peak, avg * 3) + 0.4 * avg

  const chord = steps.reduce((n, s) => n + s.notes.length, 0) / steps.length

  // jumps: each hand on its own, from one press to the next (an octave counts as much as it gets)
  const leaps: number[] = []
  for (const hand of ["right", "left"] as const) {
    const line = steps.map((s) => s.notes.filter((n) => n.hand === hand)).filter((ns) => ns.length)
    for (let i = 1; i < line.length; i++) {
      const a = Math.max(...line[i - 1].map((n) => n.midi))
      const b = Math.max(...line[i].map((n) => n.midi))
      leaps.push(Math.min(12, Math.abs(b - a)))
    }
  }
  const leap = leaps.length ? leaps.reduce((x, y) => x + y, 0) / leaps.length : 0

  const stars = density * 0.75 + (chord - 1) * 1.1 + leap * 0.07
  return Math.max(0.5, Math.round(stars * 10) / 10)
}

/** The rating on a song's card: both hands when it has both, else the hand it has. */
export function songStars(piece: Piece): number {
  const right = hasHand(piece.notes, "right")
  const left = hasHand(piece.notes, "left")
  return starRating(piece.notes, right && left ? "both" : left ? "left" : "right", piece.bpm)
}

/** Rhythm-game colors for a star rating: blue, green, yellow, orange, red, purple. */
export function starColor(stars: number) {
  if (stars < 2) return "#60a5fa"
  if (stars < 2.7) return "#4ade80"
  if (stars < 3.5) return "#facc15"
  if (stars < 4.5) return "#fb923c"
  if (stars < 6) return "#f43f5e"
  return "#c084fc"
}
