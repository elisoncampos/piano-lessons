import { describe, expect, it } from "vitest"

import { LESSONS } from "@/content/lessons"
import { SLOTS, SONGS } from "@/content/pieces"
import { alignToMotif, findMotif, fitToRange, melodySteps, parseLine, parsePitch, piece, sliceBars } from "./melody"

describe("melody notation", () => {
  it("reads pitches", () => {
    expect(parsePitch("C4")).toBe(60)
    expect(parsePitch("F#3")).toBe(54)
    expect(parsePitch("Bb2")).toBe(46)
  })

  it("reads durations, fingers, chords and rests", () => {
    const notes = parseLine("E4/3:2 r C3+E3+G3/531:1/3 D4", "right")
    expect(notes.map((n) => [n.at, n.midi, n.finger])).toEqual([
      [0, 64, 3],
      [3, 48, 5],
      [3, 52, 3],
      [3, 55, 1],
      [3 + 1 / 3, 62, undefined],
    ])
  })

  it("groups both hands by onset", () => {
    const p = piece({ id: "t", title: "t", bpm: 60, meter: 4, right: "E4 F4", left: "C3:2" })
    expect(melodySteps(p.notes, "both").map((s) => s.notes.map((n) => n.midi))).toEqual([[48, 64], [65]])
    expect(melodySteps(p.notes, "left")).toHaveLength(1)
  })

  it("moves a piece by octaves to fit a small keyboard", () => {
    const notes = parseLine("C6 E6 G6", "right")
    expect(fitToRange(notes, [48, 72]).map((n) => n.midi)).toEqual([60, 64, 67])
  })

  it("has bars that add up in every song", () => {
    for (const { piece: p } of SONGS) {
      for (const hand of ["right", "left"] as const) {
        const end = p.notes.filter((n) => n.hand === hand).reduce((e, n) => Math.max(e, n.at + n.dur), 0)
        if (end) expect(Math.abs(end % p.meter) < 1e-6 || Math.abs((end % p.meter) - p.meter) < 1e-6, `${p.id} ${hand}`).toBe(true)
      }
    }
  })

  it("gives every lesson melody a finger for each note", () => {
    for (const l of LESSONS)
      for (const s of l.steps)
        if (s.play?.kind === "melody") expect(s.play.piece.notes.every((n) => n.finger != null), l.id).toBe(true)
  })

  it("finds a motif in the tune, even under a chord", () => {
    const p = piece({ id: "t", title: "t", bpm: 60, meter: 4, right: "C5 G4+B4 D5+F#5 E5+G#5", left: "C3:4" })
    // the tune is the top of each chord: C5, B4, F#5, G#5
    expect(findMotif(p.notes, [7, 9])?.midi).toBe(71)
    expect(findMotif(p.notes, [4, 6])).toBeNull()
  })

  it("moves an imported song to the key and bar the lesson taught", () => {
    // one bar of intro, then the motif in G (G A# … no: G B C#) an octave up
    const p = piece({
      id: "t",
      title: "t",
      bpm: 120,
      meter: 4,
      right: "r:4 G5:0.5 B5:0.5 C#6:3 | G5:0.5 B5:0.5 C#6:3 | D6:4",
      left: "C3:4 G2:4 G2:4 G2:4",
    })
    const { piece: out, found, moved } = alignToMotif(p, { midi: 65, steps: [4, 6] })
    expect(found).toBe(true)
    expect(moved).toBe(65 - 79)
    const right = out.notes.filter((n) => n.hand === "right")
    expect(right.slice(0, 3).map((n) => [n.at, n.midi])).toEqual([
      [0, 65],
      [0.5, 69],
      [1, 71],
    ])
    // the intro bar is gone, the left hand moved along
    expect(out.notes.filter((n) => n.hand === "left").map((n) => [n.at, n.midi])).toEqual([
      [0, 43 - 14],
      [4, 43 - 14],
      [8, 43 - 14],
    ])
  })

  it("moves a hand by an octave when the exact one falls off the keyboard", () => {
    const p = piece({ id: "t", title: "t", bpm: 120, meter: 4, right: "G5:0.5 B5:0.5 C#6:3", left: "G2:4" })
    const { piece: out, moved } = alignToMotif(p, { midi: 65, steps: [4, 6] }, [36, 96])
    expect(moved).toBe(-14)
    expect(out.notes.map((n) => [n.hand, n.midi])).toEqual([
      ["left", 41],
      ["right", 65],
      ["right", 69],
      ["right", 71],
    ])
  })

  it("leaves a song alone when the motif is not there", () => {
    const p = piece({ id: "t", title: "t", bpm: 120, meter: 4, right: "C4 D4 E4 F4" })
    expect(alignToMotif(p, { midi: 65, steps: [4, 6] })).toMatchObject({ found: false, moved: 0, piece: p })
  })

  it("cuts bars out of a song and remembers where they were", () => {
    const p = piece({ id: "t", title: "t", bpm: 60, meter: 4, right: "C4:4 | D4:2 E4:4 | F4:2 G4:4" })
    const cut = sliceBars(p, 1, 2)
    expect(cut.firstBar).toBe(1)
    expect(cut.notes.map((n) => [n.at, n.midi, n.dur])).toEqual([
      [0, 62, 2],
      [2, 64, 2],
    ])
  })

  it("only points lessons at songs it knows", () => {
    for (const l of LESSONS)
      for (const s of l.steps) {
        const slot = s.importSong ?? s.openSong ?? (s.play?.kind === "song" ? s.play.slot : s.show?.kind === "song" ? s.show.slot : null)
        if (slot) expect(SLOTS[slot], `${l.id}: ${slot}`).toBeDefined()
      }
  })
})
