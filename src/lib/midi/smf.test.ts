import { describe, expect, it } from "vitest"

import { guessRoles, parseMidi, pieceFromMidi } from "./smf"

const vlq480 = [0x83, 0x60]

function midiFile(tracks: number[][], division = 480) {
  const bytes = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, tracks.length > 1 ? 1 : 0, 0, tracks.length, division >> 8, division & 0xff]
  for (const t of tracks) {
    const body = [...t, 0x00, 0xff, 0x2f, 0x00]
    const n = body.length
    bytes.push(0x4d, 0x54, 0x72, 0x6b, (n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff, ...body)
  }
  return new Uint8Array(bytes).buffer
}

describe("MIDI files", () => {
  it("reads tempo, meter and notes (with running status)", () => {
    const track = [
      0x00, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20, // 120 bpm
      0x00, 0xff, 0x58, 0x04, 0x03, 0x02, 0x18, 0x08, // 3/4
      0x00, 0x90, 60, 100, ...vlq480, 0x80, 60, 0, // C4, one beat
      0x00, 0x90, 64, 100, ...vlq480, 64, 0, // E4, running status, note-on velocity 0 ends it
    ]
    const data = parseMidi(midiFile([track]))
    expect(data.meter).toBe(3)
    expect(data.usPerBeat).toBe(500000)
    expect(data.parts[0].notes).toEqual([
      { midi: 60, tick: 0, dur: 480 },
      { midi: 64, tick: 480, dur: 480 },
    ])
    const p = pieceFromMidi(data, guessRoles(data), { id: "x", title: "x", simplify: true })
    expect(p.bpm).toBe(120)
    expect(p.notes.map((n) => [n.at, n.midi, n.hand])).toEqual([
      [0, 60, "right"],
      [1, 64, "right"],
    ])
  })

  it("guesses the hands from two parts and keeps the top note when simplifying", () => {
    const high = [0x00, 0x90, 72, 90, 0x00, 0x90, 76, 90, ...vlq480, 0x80, 72, 0, 0x00, 0x80, 76, 0]
    const low = [0x00, 0x91, 36, 90, ...vlq480, 0x81, 36, 0]
    const data = parseMidi(midiFile([high, low]))
    const roles = guessRoles(data)
    expect(roles).toEqual(["right", "left"])
    const p = pieceFromMidi(data, roles, { id: "x", title: "x", simplify: true })
    expect(p.notes.map((n) => [n.midi, n.hand])).toEqual([
      [36, "left"],
      [76, "right"],
    ])
  })

  it("uses track names when they say the hand", () => {
    const name = (s: string) => [0x00, 0xff, 0x03, s.length, ...[...s].map((c) => c.charCodeAt(0))]
    const lowNamedRight = [...name("Right Hand"), 0x00, 0x90, 40, 90, ...vlq480, 0x80, 40, 0]
    const highNamedLeft = [...name("Piano LH"), 0x00, 0x91, 80, 90, ...vlq480, 0x81, 80, 0]
    expect(guessRoles(parseMidi(midiFile([lowNamedRight, highNamedLeft])))).toEqual(["right", "left"])
  })

  it("rejects files that are not MIDI", () => {
    expect(() => parseMidi(new TextEncoder().encode("hello world, not midi").buffer)).toThrow("não é um MIDI")
  })
})
