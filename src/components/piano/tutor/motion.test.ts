import { describe, expect, it } from "vitest"

import { chordTutor, type TutorNote } from "@/lib/music/tutor"
import { applyTouches, FingerMotion, type Frame } from "./motion"
import { handPose } from "./pose"

const frame: Frame = {
  notes: chordTutor([60, 64, 67]),
  held: [],
  centers: new Map([
    [60, 0.5],
    [61, 0.9],
    [64, 2.5],
    [65, 3.5],
    [67, 4.5],
  ]),
  keyW: 36,
  height: 132,
}

function playback(midi: number, finger: number, onset: number): TutorNote {
  return { midi, finger, onset, hand: "right", state: "down" }
}

function setup() {
  const motion = new FingerMotion()
  motion.update(frame, 0)
  const input = (type: "on" | "off", midi: number, time: number, velocity = 0.7) =>
    motion.input({ type, midi, time, velocity, source: "midi" })
  return { motion, input }
}

describe("finger motion", () => {
  it("reassigns shared keys on every frame of C → Am → F → G → C", () => {
    const centers = new Map([53, 55, 57, 59, 60, 62, 64, 65, 67].map((midi, i) => [midi, i + 0.5]))
    const chords = [
      [60, 64, 67],
      [57, 60, 64],
      [53, 57, 60],
      [55, 59, 62],
      [60, 64, 67],
    ]
    for (const hand of ["right", "left"] as const) {
      const motion = new FingerMotion()
      for (const [index, held] of chords.entries()) {
        const notes = chordTutor(held, hand)
        const now = index * 2400
        motion.update({ ...frame, centers, notes, held }, now)
        for (let ms = 0; ms <= 300; ms += 10) {
          const { notes: current, touches } = motion.sample(now + ms)
          const assigned = (list: TutorNote[]) => list.map((n) => [n.midi, n.finger, n.hand]).sort()
          expect(assigned(current)).toEqual(assigned(notes))
          expect(assigned(touches)).toEqual(assigned(notes))
        }
      }
    }
  })

  it("lifts, strikes and rebounds even when a tap starts and ends between frames", () => {
    const { motion, input } = setup()
    const base = handPose("right", frame.notes, [], frame)!
    const tips = (ms: number) => applyTouches(base, base, motion.sample(ms).touches, frame.keyW).tips
    input("on", 64, 0)
    input("off", 64, 3)
    expect(tips(21)[2].lift).toBeGreaterThan(base.tips[2].lift)
    expect(tips(21)[2].y).toBeLessThan(base.tips[2].y)
    expect(tips(80)[2].lift).toBeLessThan(0)
    expect(tips(80)[2].y).toBeGreaterThan(base.tips[2].y)
    expect(tips(80)[0]).toEqual(base.tips[0])
    expect(motion.sample(80).touches[0]).toMatchObject({ moving: true, pressure: 1 })
    expect(tips(176)[2].lift).toBeGreaterThan(base.tips[2].lift)
    expect(tips(280)).toEqual(base.tips)
  })

  it("presses and releases individual notes of a chord independently", () => {
    const { motion, input } = setup()
    input("on", 60, 0)
    input("on", 67, 120)
    input("off", 60, 240)
    expect(motion.sample(290).touches.map((t) => t.pressure)).toEqual([0, 1])
    expect(motion.sample(900).touches).toMatchObject([{ midi: 67, pressure: 1, moving: false }])
  })

  it("uses MIDI velocity to shorten the attack and ignores unassigned notes", () => {
    const { motion, input } = setup()
    input("on", 60, 0, 0.15)
    input("on", 64, 0, 1)
    input("on", 61, 0)
    const touches = motion.sample(55).touches
    expect(touches).toHaveLength(2)
    expect(touches[1].pressure).toBeGreaterThan(touches[0].pressure)
  })

  it("keeps the played note until release when the guide advances across the thumb", () => {
    const { motion, input } = setup()
    input("on", 64, 0)
    const next = { ...frame, notes: [{ hand: "right", midi: 65, finger: 1 }] } satisfies Frame
    motion.update({ ...next, held: [64] }, 1)
    expect(motion.sample(90).notes.map((n) => n.midi)).toEqual([64])
    input("off", 64, 120)
    motion.update(next, 120)
    expect(motion.sample(168).touches[0]).toMatchObject({ contact: 0, pressure: 0 })
    expect(motion.sample(180).notes).toEqual(next.notes)
    input("on", 65, 190)
    expect(motion.sample(265).touches).toMatchObject([{ midi: 65, pressure: 1 }])
  })

  it("rearticulates repeated playback notes without retriggering on each render", () => {
    const { motion } = setup()
    const play = (onset: number, time: number) =>
      motion.update({ ...frame, notes: [playback(61, 2, onset)] }, time)
    play(0, 0)
    play(0, 100)
    expect(motion.sample(108).touches[0].pressure).toBe(1)
    play(1, 200)
    expect(motion.sample(224).touches[0].pressure).toBe(0)
    expect(motion.sample(282).touches[0].pressure).toBe(1)
    motion.update({ ...frame, notes: [] }, 320)
    expect(motion.sample(500).notes).toEqual([])
  })

  it("skips intermediate movement with reduced motion", () => {
    const { motion, input } = setup()
    input("on", 64, 0)
    expect(motion.sample(0, true).touches[0]).toMatchObject({ pressure: 1, moving: false })
    input("off", 64, 2)
    expect(motion.sample(2, true).touches).toEqual([])
  })
})
