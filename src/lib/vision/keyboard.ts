import { isBlack, mod12 } from "@/lib/music/notes"

export interface Point {
  x: number
  y: number
}
export type Range = [number, number]
export type Matrix = number[]
export interface Calibration {
  range: Range
  corners: Point[]
  keys: Key[]
  toImage: Matrix
  toKeys: Matrix
}
interface Key {
  midi: number
  left: number
  right: number
  black: boolean
}

// Coordinates on the piano run from bass to treble, and from the fallboard
// towards the player. The four points define a projective transform, so each
// key remains in place even when a camera is angled or its feed is flipped.
export function project(m: Matrix, p: Point): Point {
  const { x, y } = p
  const w = m[6] * x + m[7] * y + m[8]
  return { x: (m[0] * x + m[1] * y + m[2]) / w, y: (m[3] * x + m[4] * y + m[5]) / w }
}

function inverse(m: Matrix) {
  const [a, b, c, d, e, f, g, h, i] = m
  return [
    e * i - f * h,
    c * h - b * i,
    b * f - c * e,
    f * g - d * i,
    a * i - c * g,
    c * d - a * f,
    d * h - e * g,
    b * g - a * h,
    a * e - b * d,
  ]
}

const offsets: Record<number, number> = { 1: -0.1, 3: 0.1, 6: -0.13, 8: 0, 10: 0.13 }
export const blackDepth = 0.61
export function calibrate(corners: Point[], range: Range): Calibration | null {
  const [low, high] = range
  if (corners.length !== 4 || high - low < 7 || isBlack(low) || isBlack(high)) return null
  const turns = corners.map((p, i) => {
    const q = corners[(i + 1) % 4],
      r = corners[(i + 2) % 4]
    return (q.x - p.x) * (r.y - q.y) - (q.y - p.y) * (r.x - q.x)
  })
  if (!turns.every((t) => t > 0.015) && !turns.every((t) => t < -0.015)) return null
  const [a, b, c, d] = corners
  const dx = b.x - c.x,
    dy = b.y - c.y,
    ex = d.x - c.x,
    ey = d.y - c.y
  const sx = a.x - b.x + c.x - d.x,
    sy = a.y - b.y + c.y - d.y
  const det = dx * ey - ex * dy
  const g = (sx * ey - ex * sy) / det,
    h = (dx * sy - sx * dy) / det
  const toImage = [
    b.x - a.x + g * b.x,
    d.x - a.x + h * d.x,
    a.x,
    b.y - a.y + g * b.y,
    d.y - a.y + h * d.y,
    a.y,
    g,
    h,
    1,
  ]
  const keys: Key[] = []
  let whites = 0
  for (let midi = low; midi <= high; midi++) {
    if (isBlack(midi)) {
      const center = whites + offsets[mod12(midi)]
      keys.push({ midi, left: center - 0.3, right: center + 0.3, black: true })
    } else {
      keys.push({ midi, left: whites, right: whites + 1, black: false })
      whites++
    }
  }
  for (const key of keys) {
    key.left /= whites
    key.right /= whites
  }
  return { range, corners, keys, toImage, toKeys: inverse(toImage) }
}

export function keyOutline(cal: Calibration, key: Key) {
  const { left, right, black } = key
  const front = black ? blackDepth : 1
  return [
    { x: left, y: 0 },
    { x: right, y: 0 },
    { x: right, y: front },
    { x: left, y: front },
  ].map((p) => project(cal.toImage, p))
}

/** Ignore the narrow back of a white key when it is covered by a black key. */
export function hitDistance(cal: Calibration, midi: number, p: Point) {
  const key = cal.keys[midi - cal.range[0]]
  if (!key || !Number.isFinite(p.x + p.y) || p.y < -0.02 || p.y > (key.black ? blackDepth : 1.04)) return Infinity
  const width = key.right - key.left
  const distance = Math.abs(p.x - (key.left + key.right) / 2) / width
  if (distance > 0.52) return Infinity
  if (
    !key.black &&
    p.y <= blackDepth &&
    [midi - 1, midi + 1].some((m) => {
      const neighbor = cal.keys[m - cal.range[0]]
      return neighbor?.black && p.x > neighbor.left && p.x < neighbor.right
    })
  )
    return Infinity
  return distance
}
