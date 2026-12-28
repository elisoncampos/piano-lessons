import { describe, expect, it } from "vitest"
import { parseLine } from "./melody"
import { figure, firstVisible, notationEvents, staffStep } from "./score"

describe("scrolling score", () => {
  it("places middle C on the first ledger line in both clefs", () => {
    expect(staffStep(60, "right")).toBe(-6)
    expect(staffStep(60, "left")).toBe(6)
    expect(staffStep(64, "right")).toBe(-4)
    expect(staffStep(71, "right")).toBe(0)
    expect(staffStep(70, "right")).toBe(0) // Bb
    expect(staffStep(50, "left")).toBe(0)
    expect(staffStep(53, "left")).toBe(2)
  })
  it("uses flags and augmentation dots in quarter-note units", () => {
    expect(figure(4)).toEqual({ base: 4, dot: false, flags: 0 })
    expect(figure(3)).toEqual({ base: 2, dot: true, flags: 0 })
    expect(figure(0.75)).toEqual({ base: 0.5, dot: true, flags: 1 })
    expect(figure(0.24)).toEqual({ base: 0.25, dot: false, flags: 2 })
  })
  it("splits a held note across a bar, preserves the roll and inserts rests in the correct hand", () => {
    const notes = [...parseLine("r:3 C4:3", "right"), ...parseLine("F3:4", "left")]
    const events = notationEvents(notes, 4)
    expect(events.filter((e) => e.hand === "right")).toMatchObject([
      { at: 0, dur: 3 },
      { at: 3, dur: 1, index: 0, tie: true },
      { at: 4, dur: 2, index: 0, tie: false },
    ])
    expect(events.filter((e) => e.hand === "left")).toHaveLength(1)
    expect(notes[0]).toMatchObject({ at: 3, dur: 3 })
  })
  it("cancels accidentals in the same bar and resets them across bars", () => {
    const events = notationEvents(parseLine("C#4 C#4 C4 C#4 | C#4 Eb4", "right"), 4)
    expect(events.map((e) => e.accidental)).toEqual([
      "\uE262",
      undefined,
      "\uE261",
      "\uE262",
      "\uE262",
      "\uE260",
    ])
  })
  it("does not expand unbounded MIDI gaps or micro-pauses", () => {
    const notes = parseLine("C4 D4 E4", "right")
    notes[0].dur = 0.93
    notes[2].at = 1e8
    const events = notationEvents(notes, 4)
    expect(events.length).toBeLessThan(10)
    expect(events[1].index).toBe(1)
    expect(events.at(-1)?.at).toBe(1e8)
  })
  it("finds the start of a visible chord without dropping its first note", () => {
    const events = [{ at: 0 }, { at: 9 }, { at: 9 }, { at: 13 }]
    expect(firstVisible(events, 9)).toBe(1)
    expect(firstVisible(events, -5)).toBe(0)
    expect(firstVisible(events, 15)).toBe(4)
  })
})
