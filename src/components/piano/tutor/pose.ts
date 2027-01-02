import type { Hand } from "@/lib/music/fingering"
import { isBlack } from "@/lib/music/notes"
import { thumbPass, type TutorNote } from "@/lib/music/tutor"

export interface KeyboardLayout {
  /** Centers in white-key widths, including the piano's offsets for black keys. */
  centers: Map<number, number>
  keyW: number
  height: number
}

export const BLACK_HEIGHT = 0.62

export interface Tip {
  x: number
  y: number
  lift: number
  keyHeight: number
  free: number
}

export interface Pose {
  hand: Hand
  tips: Tip[]
  /** Centre and playing span before moving the thumb under the palm. */
  center: number
  span: number
  tuck: number
  load: number
  balance: number
}

export function contactY(height: number, keyW: number, black: boolean, finger: number) {
  const depth = Math.min(height * 0.27, keyW)
  return black
    ? height * BLACK_HEIGHT - Math.min(keyW * 0.2, 8)
    : height - depth * [0.16, 0.83, 0.96, 0.78, 0.46][finger - 1]
}

// The cue may already be on the other side of a held finger. Pivot around
// that contact, then let the other fingers travel once the key comes up.
function prepareTurn(
  pose: Pose,
  notes: TutorNote[],
  guide: { notes: TutorNote[]; held: number[] },
  layout: KeyboardLayout
) {
  const { hand, tips } = pose
  const cues = guide.notes.filter((n) => n.hand === hand && n.state !== "rest")
  if (cues.length !== 1) return
  const cue = cues[0]
  const active = notes.filter((n) => n.hand === hand && n.state !== "rest")
  const pivot = active.find((n) => thumbPass(n, cue.midi, cue.finger))
  const next = pivot ? cue : cue.passTo
  if (!next) return
  const passing = !!pivot || cue.state === "down" || guide.held.includes(cue.midi)
  const sign = hand === "right" ? 1 : -1
  const { keyW, centers } = layout
  const key = centers.get(next.midi)
  if (key == null) return
  const thumb = tips[0]
  if (next.finger !== 1) {
    // Coming back over a stationary thumb, lift the long fingers as a group.
    if (!passing || active.some((n) => n.finger !== 1)) return
    const distance = Math.min(keyW * 4, sign * (tips[next.finger - 1].x - key * keyW))
    for (const tip of tips.slice(1)) {
      tip.x -= sign * distance
      tip.lift += 0.65
      tip.y -= keyW * 0.25
    }
    pose.center -= sign * distance * 0.71
    pose.tuck = 0.95
    return
  }
  if (active.some((n) => n.finger === 1)) return
  // Begin during the index note. The thumb folds close to the front edge,
  // below the arch, while the middle/ring finger can still carry weight.
  const distance = Math.min(3.7, sign * (key - thumb.x / keyW))
  if (distance <= 0) return
  pose.tuck = passing ? 1 : 0.45
  thumb.x += sign * keyW * distance * (passing ? 0.91 : 0.39)
  thumb.y = layout.height - keyW * 0.07
  thumb.lift = passing ? 0.48 : 0.94
  thumb.keyHeight = 0
  pose.center += sign * keyW * distance * pose.tuck * 0.23
  for (const [i, tip] of tips.entries()) {
    if (!i || active.some((n) => n.finger === i + 1)) continue
    tip.x += sign * keyW * pose.tuck * (i === 1 ? 0.34 : 0.68)
    tip.lift += pose.tuck * 0.38
  }
}

/** Pin the assigned fingertips and interpolate the free ones in thumb-to-pinky order. */
export function handPose(
  hand: Hand,
  notes: TutorNote[],
  held: number[],
  layout: KeyboardLayout,
  guide = { notes, held }
): Pose | null {
  const { centers, keyW, height } = layout
  const sign = hand === "right" ? 1 : -1
  const fingers = Array.from({ length: 5 }, (_, i) => {
    const matches = notes.filter((n) => n.hand === hand && n.finger === i + 1 && centers.has(n.midi))
    return matches.find((n) => n.state !== "rest") ?? matches[0]
  })
  const anchors = fingers.flatMap((n, i) => (n ? [{ i, x: centers.get(n.midi)! }] : []))
  if (!anchors.length) return null
  // The short fingers bring the whole hand deeper into the keyboard.
  const forward = [fingers[0], fingers[4]].some((n) => n && isBlack(n.midi))
  // In a split chord the unused fingers on the inside must curl back,
  // especially when the bass sits just a third below the right thumb.
  const other = notes.filter((n) => n.hand !== hand && centers.has(n.midi))
  const gap = Math.min(...other.map((n) => sign * (anchors[0].x - centers.get(n.midi)!)))
  const squeeze = gap > 0 && anchors[0].i > 0 ? Math.max(0, Math.min(0.5, 1 - (gap - 0.4) / anchors[0].i)) : 0
  const relaxed = [-1.85, -0.9, 0, 0.85, 1.65]
  const tips = fingers.map((n, i) => {
    const prev = anchors.findLast((a) => a.i <= i)
    const next = anchors.find((a) => a.i > i)
    let x: number
    if (!prev) x = next!.x - sign * (relaxed[next!.i] - relaxed[i]) * (1 - squeeze)
    else if (!next) x = prev.x + sign * (relaxed[i] - relaxed[prev.i])
    else x = prev.x + ((next.x - prev.x) * (i - prev.i)) / (next.i - prev.i)
    if (!n && prev && next) x -= sign * (i === 1 ? 0.08 : i === 3 ? 0.04 : 0)
    const black = !!n && isBlack(n.midi)
    const down = !!n && (held.includes(n.midi) || n.state === "down")
    const resting = !n || n.state === "rest"
    const lift = down ? 0 : resting ? [0.48, 0.98, 0.69, 0.9, 0.53][i] : i === 0 ? 0.55 : 0.85
    const y = contactY(height, keyW, black, i + 1)
    const follow = forward && !black ? Math.max(keyW * 0.22, height * (1 - BLACK_HEIGHT) - keyW * 1.15) : 0
    const curl = !prev ? (next!.i - i) * squeeze * Math.min(keyW, 48) * 0.52 : 0
    const flex = down ? 3 : 0
    const depth = black ? y : Math.max(height * BLACK_HEIGHT + keyW * 0.16, y - follow)
    // Keep unassigned fingers poised over their interpolated keys. Only an
    // explicit resting thumb (scaleTutor guide) may tuck beside the index —
    // treating missing melody fingers as free curled 2–5 into a fist while one
    // tip stretched to C/D/E (frozen hand on E–B + detached finger).
    const free = i === 0 && n?.state === "rest" && !down
    return { x: x * keyW, y: depth + flex + curl, lift, keyHeight: black ? 10 : 0, free: free ? 1 : 0 }
  })
  const center = tips[0].x * 0.3 + tips[2].x * 0.375 + tips[4].x * 0.325
  const span = Math.max(4, Math.abs(tips[4].x - tips[0].x) / keyW)
  const pose = { hand, tips, center, span, tuck: 0, load: 0, balance: 0 }
  prepareTurn(pose, notes, guide, layout)
  return pose
}
