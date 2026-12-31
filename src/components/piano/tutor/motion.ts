import type { TutorNote } from "@/lib/music/tutor"
import type { NoteEvent } from "@/store/input"
import type { KeyboardLayout, Pose } from "./pose"

export interface Frame extends KeyboardLayout {
  notes: TutorNote[]
  held: number[]
}

const clamp = (t: number) => Math.min(1, Math.max(0, t))
const ease = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const RELEASE_MS = 145
const KEY_RETURN_MS = 48

interface Stroke {
  note: TutorNote
  start: number
  attack: number
  release: number
  velocity: number
  initialPressure: number
  initialContact: number
  initialWeight: number
}

// A fingertip reaches the surface first, then pushes the key down. On the way
// back the key stops at its original height and the finger continues upward.
function sample(stroke: Stroke, now: number) {
  const { start, attack, release, initialPressure, initialContact, velocity } = stroke
  const age = now - start
  const up = now - release
  const prepare = attack * 0.4
  const rise = ease(age / prepare)
  const approach = ease((age - prepare) / (attack - prepare))
  // Stop pinning the fingertip before the next pose reassigns that finger.
  const held = 1 - ease(up / KEY_RETURN_MS)
  const contact = initialContact * (1 - rise) + approach * held
  const pressure = initialPressure * (1 - rise) + ease((age - attack * 0.78) / (attack * 0.48)) * held
  const lift =
    (0.58 + 0.36 * velocity) * rise * (1 - approach) + 0.72 * Math.sin(Math.PI * clamp(up / RELEASE_MS)) ** 2
  // The wrist follows the attack and unloads more slowly than the key.
  const weight = lerp(stroke.initialWeight, 1, ease(age / (attack + 54))) * (1 - ease(up / RELEASE_MS))
  return { contact, pressure, lift, weight, moving: age < attack + 54 || release !== Infinity }
}

export function keyTravel(keyW: number) {
  return Math.min(5, Math.max(2, keyW * 0.13))
}

export function fingertipTravel(keyW: number, pressure: number, lift: number) {
  return keyTravel(keyW) * pressure - Math.min(14, keyW * 0.34) * lift
}

// Never combine two hand positions into an impossible chord at a crossing.
function conflicts(a: TutorNote, b: TutorNote) {
  if (a.hand !== b.hand) return false
  const distance = (b.midi - a.midi) * (a.hand === "right" ? 1 : -1)
  return Math.abs(distance) > 12 || distance * (b.finger - a.finger) <= 0
}

/** Keep finger attacks independent of the exercise advancing to its next cue. */
export class FingerMotion {
  private strokes = new Map<number, Stroke>()
  private frame?: Frame

  private strike(note: TutorNote, now: number, velocity: number) {
    const prior = this.strokes.get(note.midi)
    const previous = prior && sample(prior, now)
    for (const [midi, stroke] of this.strokes) {
      if (conflicts(stroke.note, note)) this.strokes.delete(midi)
    }
    const attack = 79 - 34 * clamp(velocity)
    this.strokes.set(note.midi, {
      note,
      start: now,
      attack,
      release: Infinity,
      velocity,
      initialPressure: previous?.pressure ?? 0,
      initialContact: previous?.contact ?? 0,
      initialWeight: previous?.weight ?? 0,
    })
  }

  private release(stroke: Stroke, now: number) {
    // Even a tap shorter than a display frame should make full contact.
    if (stroke.release === Infinity) stroke.release = Math.max(now, stroke.start + stroke.attack * 1.26 + 30)
  }

  input(event: NoteEvent) {
    const note = this.frame?.notes.find((n) => n.midi === event.midi)
    if (event.type === "on" && note) this.strike(note, event.time, event.velocity)
    if (event.type === "off" && note?.state !== "down") {
      const stroke = this.strokes.get(event.midi)
      if (stroke) this.release(stroke, event.time)
    }
  }

  update(frame: Frame, now: number) {
    // A held note may have left the guide already, especially at a thumb crossing.
    const down = frame.notes.filter((n) => n.state === "down")
    for (const [midi, stroke] of this.strokes) {
      if (!frame.centers.has(midi)) this.strokes.delete(midi)
      else if (!frame.held.includes(midi) && !down.some((n) => n.midi === midi)) this.release(stroke, now)
    }
    // A shared pitch can change fingers (C–E–G → A–C–E). Decide the
    // whole assignment before strike() removes conflicting old fingers.
    const attacks = frame.notes.filter((note) => {
      const current = this.strokes.get(note.midi)
      const playing = note.state === "down"
      if (!playing && !frame.held.includes(note.midi)) return false
      if (
        current &&
        note.state !== "rest" &&
        (current.note.hand !== note.hand || current.note.finger !== note.finger)
      )
        return true
      if (playing) return !current || current.release !== Infinity || current.note.onset !== note.onset
      return !current && !this.frame?.held.includes(note.midi)
    })
    for (const note of attacks) {
      const previous = this.strokes.get(note.midi)?.note
      if (previous && (previous.hand !== note.hand || previous.finger !== note.finger)) {
        this.strokes.delete(note.midi)
      }
      this.strike(note, now, 0.7)
    }
    this.frame = frame
  }

  sample(now: number, immediate = false) {
    const notes: TutorNote[] = []
    const touches = []
    const guide = this.frame?.notes ?? []
    for (const [midi, stroke] of this.strokes) {
      if (now >= stroke.release + RELEASE_MS || (immediate && stroke.release !== Infinity)) {
        this.strokes.delete(midi)
        continue
      }
      const { note } = stroke
      const values = immediate
        ? { contact: 1, pressure: 1, lift: 0, weight: 1, moving: false }
        : sample(stroke, now)
      touches.push({ ...values, ...note })
      // As soon as the key is back up, the hand can travel during the rebound.
      if (now - stroke.release < KEY_RETURN_MS || !guide.some((n) => n.hand === note.hand)) {
        notes.push({ ...note, state: undefined })
      }
    }
    const blocked = guide.filter(
      (n) => n.state !== "rest" && notes.some((p) => p.midi !== n.midi && conflicts(p, n))
    )
    for (const n of guide) {
      if (n.state === "rest" && blocked.some((b) => b.hand === n.hand)) continue
      if (notes.some((p) => conflicts(p, n))) continue
      notes.push(n.state === "down" ? { ...n, state: undefined } : n)
    }
    return { notes, touches }
  }
}

type Touches = ReturnType<FingerMotion["sample"]>["touches"]

export function applyTouches(pose: Pose, target: Pose, touches: Touches, keyW: number): Pose {
  const tips = pose.tips.slice()
  let load = 0
  let balance = 0
  for (const { hand, finger, contact, pressure, lift, weight } of touches) {
    if (hand !== pose.hand) continue
    const i = finger - 1
    load += weight
    balance += (weight * (i - 2)) / 2
    const tip = tips[i]
    const key = target.tips[i]
    // A contact cannot pull one finger ahead of the moving palm. Lower
    // the pad only as the interpolated hand arrives over the destination.
    const landed = 1 - ease(Math.abs(tip.x - key.x) / (keyW * 0.45))
    // The 3-D solver uses centimetres of lift. Also project a small arc
    // toward the back of the keyboard so the lift reads from above.
    tips[i] = {
      x: tip.x,
      y: lerp(tip.y, key.y, contact * landed) + fingertipTravel(keyW, pressure * landed, lift),
      lift: tip.lift * (1 - contact * landed) + lift - pressure * landed * 0.6,
      keyHeight: lerp(tip.keyHeight, key.keyHeight, contact * landed),
      free: tip.free * (1 - contact * landed),
    }
  }
  return { ...pose, tips, load: clamp(load), balance: balance / Math.max(1, load) }
}
