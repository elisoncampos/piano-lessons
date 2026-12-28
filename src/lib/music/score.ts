import type { MelodyNote } from "./melody"
import type { Hand } from "./fingering"
import { LETTERS, neutralSpelling } from "./notes"

/** Distance in line/space steps above the middle line (B4 or D3). */
export function staffStep(midi: number, hand: Hand) {
  return (
    (Math.floor(midi / 12) - 5) * 7 +
    LETTERS.indexOf(neutralSpelling(midi).letter) -
    (hand === "right" ? 6 : -6)
  )
}

const lengths = [6, 4, 3, 2, 1.5, 1, 0.75, 0.5, 0.375, 0.25, 0.1875, 0.125, 0.0625]
export function figure(duration: number) {
  const beats = lengths.reduce((a, b) => (Math.abs(duration - a) <= Math.abs(duration - b) ? a : b))
  const dot = [6, 3, 1.5, 0.75, 0.375, 0.1875].includes(beats)
  const base = dot ? beats / 1.5 : beats
  return { base, dot, flags: Math.max(0, -Math.log2(base)) }
}
export interface Mark {
  at: number
  dur: number
  hand: Hand
  index?: number
  accidental?: string
  tie?: boolean
}
/** Keep exact performance times on the roll. Split long written notes at the barline. */
export function notationEvents(notes: MelodyNote[], meter: number) {
  if (!Number.isFinite(meter) || meter < 0.25) meter = 4
  const events: Mark[] = []
  const sorted = notes.map((n, index) => ({ ...n, index })).sort((a, b) => a.at - b.at || a.midi - b.midi)
  for (const hand of ["right", "left"] as const) {
    const alterations = new Map<number, number>()
    let lastBar = -1
    let end = 0
    for (const n of sorted) {
      if (n.hand !== hand || !Number.isFinite(n.at) || !Number.isFinite(n.dur) || n.dur <= 0) continue
      const bar = Math.floor((n.at + 1e-6) / meter)
      if (bar !== lastBar) {
        lastBar = bar
        alterations.clear()
      }
      const key = staffStep(n.midi, hand)
      const accidental = neutralSpelling(n.midi).acc
      const changed = (alterations.get(key) ?? 0) !== accidental
      alterations.set(key, accidental)
      // Ignore tiny release gaps produced by MIDI keyboards.
      // A corrupt MIDI can place the next event millions of bars away.
      if (n.at - end > meter * 16) end = Math.max(end, (bar - 1) * meter)
      while (n.at - end >= 0.24) {
        const available = Math.min(n.at - end, meter - (end % meter))
        const dur = lengths.find((b) => b <= available + 1e-6)
        if (!dur) {
          end += available
          continue
        }
        events.push({ hand, at: end, dur })
        end += dur
      }
      let at = n.at
      const finish = n.at + Math.min(n.dur, 64 * meter)
      while (at < finish - 1e-6) {
        const bound = (Math.floor((at + 1e-6) / meter) + 1) * meter
        const room = Math.min(bound, finish) - at
        const dur =
          room > 4 || (room >= 0.5 && Number.isInteger(room * 4) && !lengths.includes(room))
            ? (lengths.find((value) => value <= room + 1e-6) ?? room)
            : room
        const tie = at + dur < finish - 1e-6
        events.push({
          hand,
          at,
          dur,
          index: n.index,
          tie,
          accidental:
            at !== n.at || !changed
              ? undefined
              : accidental === 1
                ? "\uE262"
                : accidental === -1
                  ? "\uE260"
                  : "\uE261",
        })
        at += dur
      }
      end = Math.max(end, finish)
    }
  }
  return events.sort((a, b) => a.at - b.at)
}
export function firstVisible(events: { at: number }[], min: number) {
  let lo = 0,
    hi = events.length
  while (lo < hi) {
    const i = (lo + hi) >> 1
    if (events[i].at < min) lo = i + 1
    else hi = i
  }
  return lo
}
