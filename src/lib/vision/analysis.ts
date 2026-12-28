import type { Hand } from "@/lib/music/fingering"
import { hitDistance, project, type Calibration, type Point } from "./keyboard"

export interface Joint extends Point {
  z: number
}
export interface TrackedHand {
  points: Joint[]
  world: Joint[]
}
export interface Frame {
  time: number
  hands: TrackedHand[]
}
export type Finger = { hand: Hand; finger: number }
export type Posture = "flat" | "sideways"
export interface Reading extends Finger {
  posture?: Posture
}
export const tips = [4, 8, 12, 16, 20]
export const sampleDelay = 165

// Joint angle from the 3D model, avoiding the apparent straightening
// that occurs when a curled finger points towards the lens.
function straight(a: Joint, b: Joint, c: Joint) {
  const x = a.x - b.x,
    y = a.y - b.y,
    z = a.z - b.z
  const u = c.x - b.x,
    v = c.y - b.y,
    w = c.z - b.z
  const norm = Math.hypot(x, y, z) * Math.hypot(u, v, w)
  return norm > 1e-6 && (x * u + y * v + z * w) / norm < -0.968
}

function candidate(cal: Calibration, midi: number, frame: Frame): Reading | null {
  const candidates: (Reading & { distance: number })[] = []
  for (const { points, world } of frame.hands) {
    if (points.length !== 21) continue
    const joints = points.map((p) => project(cal.toKeys, p))
    const wrist = joints[0],
      index = joints[5],
      pinky = joints[17],
      middle = joints[9]
    // Use the calibrated keyboard rather than screen left/right. A camera
    // placed at the opposite end or mirrored by a driver must still work.
    const span = pinky.x - index.x
    const width = cal.keys[0].right
    if (Math.abs(span) < width * 1.05 || middle.y >= wrist.y || Math.abs(span) > width * 6) continue
    const hand = span > 0 ? "right" : "left"
    const sideways = Math.abs(middle.x - wrist.x) / width > Math.max(2, (wrist.y - middle.y) * 5)
    tips.forEach((tip, i) => {
      const distance = hitDistance(cal, midi, joints[tip])
      if (!Number.isFinite(distance)) return
      const flat =
        i > 0 &&
        world.length === 21 &&
        straight(world[tip - 3], world[tip - 2], world[tip - 1]) &&
        straight(world[tip - 2], world[tip - 1], world[tip])
      candidates.push({ hand, finger: i + 1, distance, posture: flat ? "flat" : sideways ? "sideways" : undefined })
    })
  }
  candidates.sort((a, b) => a.distance - b.distance)
  const first = candidates[0]
  if (!first || first.distance > 0.46 || (candidates[1] && candidates[1].distance - first.distance < 0.27))
    return null
  return first
}

/** Vote only on the pressed MIDI key. The lesson's suggested finger never
 * enters the vote. Two independent frames must agree near the attack. */
export function readFinger(cal: Calibration, frames: Frame[], midi: number, time: number): Reading | null {
  const samples = frames.filter((f) => f.time >= time - 105 && f.time <= time + 120)
  const votes = samples.flatMap((f) => {
    const value = candidate(cal, midi, f)
    return value ? [{ value, time: f.time }] : []
  })
  if (votes.length < 2) return null
  const near = votes.find((v) => Math.abs(v.time - time) <= 70)
  if (!near) return null
  const { hand, finger } = near.value
  const agree = votes.filter((v) => v.value.hand === hand && v.value.finger === finger)
  if (
    agree.length < 2 ||
    agree.length < samples.length * 0.6 ||
    agree.length < votes.length * 0.8 ||
    agree.at(-1)!.time - agree[0].time < 20 ||
    agree.at(-1)!.time < time - 20
  )
    return null
  const posture =
    agree.length >= 3 && agree.every((v) => v.value.posture === near.value.posture) ? near.value.posture : undefined
  return { hand, finger, posture }
}

export interface Sample {
  index: number
  midi: number
  expected: Finger
  observed: Reading | null
}

export function matches(s: Sample) {
  return !!s.observed && s.expected.hand === s.observed.hand && s.expected.finger === s.observed.finger
}

/** A block chord counts as one gesture. Require three distinct attacks
 * from the same hand before suggesting a change in posture. */
export function postureAt(samples: Sample[], end = samples.length - 1) {
  const last = samples[end]?.observed
  if (!last?.posture) return
  let previous = -1
  let count = 0
  for (let i = end; i >= 0; i--) {
    const { index, observed } = samples[i]
    if (index === previous) continue
    if (!observed || observed.hand !== last.hand || observed.posture !== last.posture) return
    previous = index
    if (++count === 3) return last.posture
  }
}

export function summarize(samples: Sample[]) {
  const visible = samples.filter((s) => s.observed)
  const differences = visible.filter((s) => !matches(s))
  return {
    seen: visible.length,
    matched: visible.length - differences.length,
    differences,
    pose: samples.find((_, i) => postureAt(samples, i)),
  }
}
