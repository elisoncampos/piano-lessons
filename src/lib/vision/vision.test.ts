import { describe, expect, it } from "vitest"
import { calibrate, project, hitDistance, keyOutline, type Calibration, type Point } from "./keyboard"
import { readFinger, postureAt, summarize, type Joint, type Sample, type TrackedHand } from "./analysis"

const corners = [
  { x: 0.07, y: 0.15 },
  { x: 0.89, y: 0.2 },
  { x: 0.94, y: 0.7 },
  { x: 0.04, y: 0.65 },
]
const cal = calibrate(corners, [60, 72])!
const mirrored = calibrate(
  corners.map(({ x, y }) => ({ x: 1 - x, y })),
  [60, 72]
)!
const times = [-78, -30, 16, 58, 99]
const frames = (...hands: TrackedHand[]) => times.map((t) => ({ time: 1000 + t, hands }))
function keyCenter(midi: number) {
  const key = cal.keys[midi - 60]
  return { x: (key.left + key.right) / 2, y: key.black ? 0.38 : 0.78 }
}
function joint(calibration: Calibration, p: Point): Joint {
  return { ...project(calibration.toImage, p), z: 0 }
}
function hand(midi = 64, finger = 3, side: "right" | "left" = "right", calibration = cal): TrackedHand {
  const points = Array.from({ length: 21 }, () => joint(calibration, { x: 0.4, y: 1.15 }))
  points[0] = joint(calibration, { x: 0.4, y: 1.32 })
  points[5] = joint(calibration, { x: side === "right" ? 0.24 : 0.55, y: 1 })
  points[17] = joint(calibration, { x: side === "right" ? 0.55 : 0.24, y: 1 })
  points[9] = joint(calibration, { x: 0.4, y: 1 })
  points[finger * 4] = joint(calibration, keyCenter(midi))
  return { points, world: [] }
}

describe("calibrating a visible part of the piano", () => {
  it("rejects incomplete, crossed and degenerate corners or invalid key selections", () => {
    expect(calibrate(corners.slice(0, 3), [60, 72])).toBeNull()
    expect(calibrate([corners[0], corners[2], corners[1], corners[3]], [60, 72])).toBeNull()
    expect(
      calibrate(
        corners.map((p) => ({ ...p, y: 0.5 })),
        [60, 72]
      )
    ).toBeNull()
    expect(calibrate(corners, [61, 72])).toBeNull()
    expect(calibrate(corners, [72, 60])).toBeNull()
  })
  it("places the outer edges correctly and reverses the perspective transform for every key", () => {
    expect(cal.keys.length).toBe(13)
    for (const grid of [cal, mirrored]) {
      expect(keyOutline(grid, grid.keys[0])[0]).toEqual(grid.corners[0])
      const end = keyOutline(grid, grid.keys[12])[2]
      expect(end.x).toBeCloseTo(grid.corners[2].x)
      expect(end.y).toBeCloseTo(grid.corners[2].y)
      for (const key of grid.keys) {
        const center = keyCenter(key.midi)
        const p = project(grid.toKeys, project(grid.toImage, center))
        expect(p.x).toBeCloseTo(center.x)
        expect(p.y).toBeCloseTo(center.y)
        expect(hitDistance(grid, key.midi, p)).toBeCloseTo(0)
      }
    }
  })
  it("distinguishes black keys from white keys in front of them and ignores off-keyboard contacts", () => {
    const black = keyCenter(61)
    expect(hitDistance(cal, 60, black)).toBe(Infinity)
    expect(hitDistance(cal, 61, { ...black, y: 0.8 })).toBe(Infinity)
    expect(hitDistance(cal, 60, { ...black, y: 0.8 })).toBeLessThan(0.5)
    expect(hitDistance(cal, 60, { x: 0.05, y: 1.5 })).toBe(Infinity)
    expect(hitDistance(cal, 59, black)).toBe(Infinity)
  })
})

describe("finger evidence around MIDI attacks", () => {
  it("tracks either hand including a mirrored feed without consulting the lesson's finger", () => {
    for (const grid of [cal, mirrored]) {
      for (const side of ["right", "left"] as const)
        for (const finger of [1, 2, 3, 4, 5]) {
          expect(readFinger(grid, frames(hand(61, finger, side, grid)), 61, 1000)).toMatchObject({
            hand: side,
            finger,
          })
        }
    }
  })
  it("can identify two different notes in a simultaneous attack", () => {
    const snap = frames(hand(60, 5, "left"), hand(67, 1))
    expect(readFinger(cal, snap, 60, 1000)).toMatchObject({ hand: "left", finger: 5 })
    expect(readFinger(cal, snap, 67, 1000)).toMatchObject({ hand: "right", finger: 1 })
  })
  it("rejects occlusion, close competitors, too little evidence and a stale feed", () => {
    const a = hand()
    expect(readFinger(cal, frames(), 64, 1000)).toBeNull()
    expect(readFinger(cal, frames(a, hand(64, 4)), 64, 1000)).toBeNull()
    expect(readFinger(cal, frames(a).slice(2, 3), 64, 1000)).toBeNull()
    expect(readFinger(cal, frames(a), 64, 1500)).toBeNull()
    expect(readFinger(cal, frames(a), 64, 1100 + 100)).toBeNull()
    expect(readFinger(cal, [...frames(a).slice(0, 2), ...frames(hand(64, 1)).slice(2)], 64, 1000)).toBeNull()
    a.points[8] = a.points[12]
    expect(readFinger(cal, frames(a), 64, 1000)).toBeNull()
  })
  it("only estimates straight fingers with consistent 3D evidence", () => {
    const straight = hand()
    straight.world = Array.from({ length: 21 }, (_, i) => ({ x: 0, y: i * 0.01, z: 0 }))
    expect(readFinger(cal, frames(straight), 64, 1000)?.posture).toBe("flat")
    straight.world[11].z = 0.02
    expect(readFinger(cal, frames(straight), 64, 1000)?.posture).toBeUndefined()
    const tilted = hand()
    tilted.points[0] = joint(cal, { x: 0.02, y: 1.35 })
    expect(readFinger(cal, frames(tilted), 64, 1000)?.posture).toBe("sideways")
  })
  it("requires three separate gestures before a posture hint, and excludes unknown notes from comparisons", () => {
    const s: Sample = {
      index: 0,
      midi: 60,
      expected: { hand: "right", finger: 1 },
      observed: { hand: "right", finger: 1, posture: "flat" },
    }
    expect(postureAt([s, s, s])).toBeUndefined()
    const three = [s, { ...s, index: 1 }, { ...s, index: 2 }]
    expect(postureAt(three)).toBe("flat")
    const unknown = { ...s, index: 3, observed: null }
    expect(postureAt([...three, unknown])).toBeUndefined()
    expect(summarize([...three, unknown, { ...s, expected: { hand: "left", finger: 1 } }])).toMatchObject({
      seen: 4,
      matched: 3,
      pose: { index: 2 },
    })
  })
})
