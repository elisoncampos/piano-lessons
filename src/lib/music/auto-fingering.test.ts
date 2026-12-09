/// <reference types="node" /> -- to read the files in midi/
import { readdirSync, readFileSync } from "node:fs"

import { describe, expect, it } from "vitest"

import * as PIECES from "@/content/pieces"
import { guessRoles, parseMidi, pieceFromMidi } from "@/lib/midi/smf"

import { fingerHand, withFingers } from "./auto-fingering"
import type { Hand } from "./fingering"
import type { MelodyNote, Piece } from "./melody"
import { isBlack } from "./notes"

/** One note after another (beats long), fingered; returns the fingers as a string. */
function fingers(
  midis: (number | null)[],
  hand: Hand,
  { beat = 0.5, bpm = 100 } = {}
) {
  const notes: MelodyNote[] = []
  midis.forEach(
    (midi, i) =>
      midi != null && notes.push({ at: i * beat, dur: beat, midi, hand })
  )
  fingerHand(notes, hand, bpm)
  return notes.map((n) => n.finger).join("")
}

const C_MAJOR = [60, 62, 64, 65, 67, 69, 71, 72]

describe("fingerHand", () => {
  it("fingers scales the way they're taught", () => {
    expect(fingers(C_MAJOR, "right")).toBe("12312345")
    expect(fingers([...C_MAJOR].reverse(), "right")).toBe("54321321")
    expect(
      fingers(
        C_MAJOR.map((m) => m - 12),
        "left"
      )
    ).toBe("54321321")
    expect(fingers([67, 69, 71, 72, 74, 76, 78, 79], "right")).toBe("12312345") // G major
    expect(fingers([65, 67, 69, 70, 72, 74, 76, 77], "right")).toBe("12341234") // F major: B♭ with 4
  })

  it("keeps the thumb off black keys", () => {
    const eFlat = [63, 65, 67, 68, 70, 72, 74, 75]
    const f = fingers(eFlat, "right")
    expect([...f].filter((x, i) => x === "1" && isBlack(eFlat[i]))).toEqual([])
  })

  it("stays in a five-finger position while the tune does", () => {
    expect(
      fingers([64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64], "right")
    ).toBe("334554321123")
    // a fifth in the bass: pinky and thumb
    expect(fingers([48, 55, 48, 55], "left", { beat: 2 })).toBe("5151")
  })

  it("moves the hand during a rest", () => {
    expect(fingers([60, 62, 64, null, 72, 74, 76], "right")).toBe("123123")
  })

  it("keeps the finger of a slow repeated note, changes it on fast ones", () => {
    expect(fingers([67, 67, 67, 67], "right")).toMatch(/^(\d)\1\1\1$/)
    const fast = fingers([67, 67, 67, 67, 67, 67], "right", {
      beat: 0.25,
      bpm: 150,
    })
    expect(new Set(fast).size).toBeGreaterThan(1)
  })

  it("doesn't reuse the finger holding a key", () => {
    const notes: MelodyNote[] = [
      { at: 0, dur: 4, midi: 60, hand: "right" },
      ...[64, 65, 67].map((midi, i) => ({
        at: 1 + i,
        dur: 1,
        midi,
        hand: "right" as const,
      })),
    ]
    fingerHand(notes, "right", 100)
    expect(notes.slice(1).map((n) => n.finger)).not.toContain(notes[0].finger)
  })

  it("fingers chords as usual", () => {
    const chord = (hand: Hand) => {
      const notes: MelodyNote[] = [60, 64, 67].map((midi) => ({
        at: 0,
        dur: 2,
        midi,
        hand,
      }))
      fingerHand(notes, hand, 90)
      return notes.map((n) => n.finger).join("")
    }
    expect(chord("right")).toBe("135")
    expect(chord("left")).toBe("531")
  })

  it("agrees with most of the fingers written for the app's songs", () => {
    let same = 0
    let all = 0
    for (const value of Object.values(PIECES)) {
      const piece = value as Piece
      if (!piece?.notes) continue
      for (const hand of ["right", "left"] as const) {
        const written = piece.notes.filter((n) => n.hand === hand && n.finger)
        const mine = written.map((n) => ({ ...n, finger: undefined }))
        fingerHand(mine, hand, piece.bpm)
        same += mine.filter((n, i) => n.finger === written[i].finger).length
        all += written.length
      }
    }
    expect(same / all).toBeGreaterThan(0.88)
  })

  it("gives a playable fingering to every song in the midi folder", () => {
    const dir = "midi/Zelda - Ocarina of Time"
    let moves = 0
    let sameFinger = 0
    for (const file of readdirSync(dir)) {
      const buf = readFileSync(`${dir}/${file}`)
      const data = parseMidi(
        buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
      )
      const piece = pieceFromMidi(data, guessRoles(data), {
        id: file,
        title: file,
        simplify: true,
      })
      const sec = 60 / piece.bpm
      for (const hand of ["right", "left"] as const) {
        const mine = piece.notes.filter((n) => n.hand === hand)
        expect(mine.every((n) => n.finger! >= 1 && n.finger! <= 5)).toBe(true)
        for (let i = 1; i < mine.length; i++) {
          const [a, b] = [mine[i - 1], mine[i]]
          // only notes played legato and in time: after a rest the hand may lift and land anywhere
          if (
            b.at === a.at ||
            (b.at - a.at - a.dur) * sec > 0.24 ||
            (b.at - a.at) * sec >= 0.9
          )
            continue
          moves++
          if (a.finger === b.finger && a.midi !== b.midi) sameFinger++
          // two fingers other than the thumb never cross (2 over 3…)
          const up = Math.sign(b.midi - a.midi) * (hand === "left" ? -1 : 1)
          if (a.finger !== 1 && b.finger !== 1 && a.finger !== b.finger)
            expect(up, `${file} ${hand} nota ${i}`).not.toBe(
              -Math.sign(b.finger! - a.finger!)
            )
        }
      }
    }
    expect(moves).toBeGreaterThan(10_000)
    expect(sameFinger / moves).toBeLessThan(0.01)
  })
})

describe("withFingers", () => {
  it("fills in only the hands that have no fingers written", () => {
    const piece: Piece = {
      id: "x",
      title: "x",
      bpm: 100,
      meter: 4,
      notes: [
        { at: 0, dur: 1, midi: 60, hand: "right", finger: 3 },
        { at: 1, dur: 1, midi: 62, hand: "right", finger: 4 },
        { at: 0, dur: 2, midi: 48, hand: "left" },
        { at: 2, dur: 2, midi: 55, hand: "left" },
      ],
    }
    const out = withFingers(piece)
    expect(out.notes.map((n) => n.finger)).toEqual([3, 4, 5, 1])
    expect(piece.notes[2].finger).toBeUndefined()
  })
})
