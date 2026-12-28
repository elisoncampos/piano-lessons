import { describe, expect, it } from "vitest"

import { buildChord, CHORD_TYPES, inversionCount, voicing } from "./chords"
import { scaleFingering } from "./fingering"
import { buildScale, scaleRun, SCALE_TYPES } from "./scales"
import { chordTutor, melodyTutor, scaleTutor, suggestedFingers, sustainedFingers } from "./tutor"

describe("tutor fingering", () => {
  it("mirrors a chord and respects the actual inversion", () => {
    expect(chordTutor([60, 64, 67], "left").map((n) => n.finger)).toEqual([5, 3, 1])
    expect(chordTutor([64, 67, 72])).toEqual([
      { hand: "right", midi: 64, finger: 1 },
      { hand: "right", midi: 67, finger: 2 },
      { hand: "right", midi: 72, finger: 5 },
    ])
    expect(chordTutor([60, 64, 67, 74]).map((n) => n.hand)).toEqual(["left", "right", "right", "right"])
  })

  it("moves the hand only at the thumb crossing, in either direction", () => {
    const scale = buildScale(0, "major")
    const up = scaleRun(scale.type, "up")
    const fingering = suggestedFingers(scale, "right")
    const before = scaleTutor("right", 48, up, fingering, 2)
    expect(before[0]).toEqual({ hand: "right", midi: 52, finger: 3, passTo: { midi: 53, finger: 1 } })
    expect(before.slice(1).every((n) => n.state === "rest" && n.midi < 53)).toBe(true)
    const after = scaleTutor("right", 48, up, fingering, 3)
    expect(after.map((n) => n.midi)).toEqual([53, 55, 57, 59, 60])
    expect(after[0].finger).toBe(1)
    const down = scaleTutor("right", 48, up.toReversed(), fingering.toReversed(), 5)
    expect(down[0]).toEqual({ hand: "right", midi: 52, finger: 3 })
    expect(down.slice(1)).toEqual(before.slice(1))
    expect(scaleTutor("right", 48, up, fingering, up.length)).toEqual([])
  })

  it("keeps all the notes in every inversion within an octave per hand", () => {
    for (const type of CHORD_TYPES) {
      const chord = buildChord(0, type.id)
      for (let i = 0; i < inversionCount(type); i++) {
        const notes = voicing(chord, i)
        const plan = chordTutor(notes)
        expect(plan.map((n) => n.midi)).toEqual(notes)
        for (const hand of ["left", "right"]) {
          const part = plan.filter((n) => n.hand === hand)
          if (!part.length) continue
          expect(part.at(-1)!.midi - part[0].midi).toBeLessThanOrEqual(12)
          expect(new Set(part.map((n) => n.finger)).size).toBe(part.length)
        }
      }
    }
  })

  it("uses the standard fingering when available and suggests valid fingers for other scales", () => {
    for (const type of SCALE_TYPES) {
      for (const hand of ["left", "right"] as const) {
        const fingers = suggestedFingers(buildScale(6, type.id), hand, 2)
        const standard = scaleFingering(6, type.id, hand, 2)
        if (standard) expect(fingers).toEqual(standard)
        expect(fingers).toHaveLength(scaleRun(type, "up", 2).length)
        expect(fingers.every((f) => f >= 1 && f <= 5)).toBe(true)
      }
    }
  })

  it("keeps the accompaniment in place without asking for it again", () => {
    const targets = melodyTutor([{ hand: "right", midi: 62, finger: 2, at: 1, dur: 1 }], 12)
    const resting = sustainedFingers(
      [
        { hand: "left", midi: 48, finger: 5, at: 0, dur: 4 },
        { hand: "left", midi: 50, finger: 4, at: 0, dur: 1 },
      ],
      targets,
      1,
      12
    )
    expect(resting).toEqual([{ hand: "left", midi: 60, finger: 5, state: "rest" }])
    expect(targets[0].midi).toBe(74)
  })
})
