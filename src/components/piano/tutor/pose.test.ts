/// <reference types="node" />
import { readFileSync } from "node:fs"
import { SkinnedMesh, Vector3 } from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { describe, expect, it } from "vitest"

import { ODE } from "@/content/pieces"
import { SongGame } from "@/lib/game/song-game"
import { runFingering } from "@/lib/music/fingering"
import { buildScale, scaleRun } from "@/lib/music/scales"
import { chordTutor, melodyTutor, suggestedFingers, scaleTutor, type TutorNote } from "@/lib/music/tutor"
import { createHand } from "./hand"
import { applyTouches, FingerMotion } from "./motion"
import { handPose } from "./pose"
import { interpolate } from "./renderer"

const layout = {
  keyW: 32,
  height: 140,
  centers: new Map([
    [60, 0.5],
    [61, 0.9],
    [62, 1.5],
    [63, 2.1],
    [64, 2.5],
    [65, 3.5],
    [67, 4.5],
    [68, 5],
    [69, 5.5],
    [70, 6.13],
    [71, 6.5],
    [72, 7.5],
    [74, 8.5],
  ]),
}

async function loadRig() {
  const bytes = readFileSync("public/models/hand/right.glb")
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, "")
  const model = createHand(scene)
  const skin = model.mesh.getObjectByProperty("isSkinnedMesh", true) as SkinnedMesh
  return { model, bones: skin.skeleton.bones }
}

describe("3D hand placement", () => {
  it("aligns the song player's selected hands at each attack", async () => {
    const { model, bones } = await loadRig()
    const centers = new Map(
      Array.from({ length: 37 }, (_, i) => i + 36)
        .filter((m) => [0, 2, 4, 5, 7, 9, 11].includes(m % 12))
        .map((m, i) => [m, i + 0.5])
    )
    const audio = {
      now: () => 0,
      latency: () => 0,
      schedule() {},
      click() {},
      stopScheduled() {},
    }
    for (const hands of ["left", "right", "both"] as const) {
      const game = new SongGame({ ...ODE, mode: "listen", hands, audio })
      const motion = new FingerMotion()
      game.play(0)
      const mine = ODE.notes.filter((n) => hands === "both" || n.hand === hands)
      for (const at of new Set(mine.map((n) => n.at).sort((a, b) => a - b))) {
        const now = ((at - game.startPos) * 60000) / ODE.bpm
        game.tick(now)
        const notes = game.tutorNotes()
        const frame = { ...layout, centers, notes, held: [] }
        motion.update(frame, now)
        const sample = motion.sample(now + 160)
        for (const { hand, midi } of mine.filter((n) => n.at === at)) {
          const target = notes.find((n) => n.midi === midi && n.hand === hand)
          expect(target?.state).toBe("down")
          const pose = handPose(hand, sample.notes, [], frame, frame)!
          model.update(applyTouches(pose, pose, sample.touches, layout.keyW), layout.keyW, layout.height)
          const tip = bones[target!.finger * 5 - 1].getWorldPosition(new Vector3())
          expect(tip.x).toBeCloseTo(centers.get(midi)! * layout.keyW, 1)
        }
      }
    }
    model.dispose()
  })

  it("keeps both scales on their keys through independent thumb turns in practice and playback", async () => {
    const { model, bones } = await loadRig()
    const scale = buildScale(0, "major")
    const run = scaleRun(scale.type, "updown")
    const hands = ["left", "right"] as const
    const steps = run.map((semitones, at) =>
      hands.map((hand) => ({
        hand,
        at,
        dur: 1,
        midi: (hand === "left" ? 48 : 60) + semitones,
        finger: runFingering(suggestedFingers(scale, hand), "updown")![at],
      }))
    )
    const centers = new Map(
      run.slice(0, 8).flatMap(
        (s, i) =>
          [
            [48 + s, i],
            [60 + s, i + 7],
          ] as [number, number][]
      )
    )
    for (const playing of [false, true]) {
      const motion = new FingerMotion()
      const turns = []
      for (const [i, step] of steps.entries()) {
        const notes = melodyTutor(step, 0, playing, steps[i + 1])
        const frame = {
          ...layout,
          centers,
          notes,
          held: playing ? [] : step.map((n) => n.midi),
        }
        motion.update(frame, i * 400)
        const sample = motion.sample(i * 400 + 190)
        for (const { hand, finger, midi, passTo } of notes) {
          const pose = handPose(hand, sample.notes, [], frame, frame)!
          if (passTo) {
            expect(pose.tuck).toBeGreaterThan(0)
            turns.push([hand, midi, passTo.midi])
          }
          model.update(applyTouches(pose, pose, sample.touches, layout.keyW), layout.keyW, layout.height)
          const tip = bones[finger * 5 - 1].getWorldPosition(new Vector3())
          expect(tip.x).toBeCloseTo(centers.get(midi)! * layout.keyW, 1)
        }
      }
      expect(turns).toEqual([
        ["right", 64, 65],
        ["left", 55, 57],
        ["left", 57, 55],
        ["right", 65, 64],
      ])
    }
    model.dispose()
  })

  it("moves the palm and all three fingertips together from C to Am", async () => {
    const { model, bones } = await loadRig()
    const centers = new Map([57, 59, 60, 62, 64, 65, 67].map((midi, i) => [midi, i + 0.5]))
    const keyboard = { ...layout, centers, keyW: 49, height: 152 }
    for (const hand of ["left", "right"] as const) {
      const motion = new FingerMotion()
      const chord = (held: number[], time: number) => {
        motion.update({ ...keyboard, notes: chordTutor(held, hand), held }, time)
        return handPose(hand, motion.sample(time).notes, [], keyboard)!
      }
      const from = chord([60, 64, 67], 0)
      const target = chord([57, 60, 64], 2400)
      for (let ms = 0; ms <= 160; ms += 10) {
        const t = Math.min(ms / 130, 1)
        const pose = interpolate(from, target, t * t * (3 - 2 * t), keyboard.keyW)
        const { touches } = motion.sample(2400 + ms)
        model.update(applyTouches(pose, target, touches, keyboard.keyW), keyboard.keyW, keyboard.height)
        for (const { midi, finger } of chordTutor([57, 60, 64], hand)) {
          const tip = bones[finger * 5 - 1].getWorldPosition(new Vector3())
          const destination = centers.get(midi)! * keyboard.keyW
          expect(tip.x).toBeCloseTo(destination + pose.center - target.center, 1)
        }
      }
    }
    model.dispose()
  })

  it("keeps thumb segments rigid and leaves room to flex on contact and at rest", async () => {
    const { model, bones } = await loadRig()
    const segments = [1, 2, 3].map((i) => bones[i].position.distanceTo(bones[i + 1].position))
    const reach = segments.reduce((sum, length) => sum + length, 0)
    for (const hand of ["left", "right"] as const) {
      const chord = chordTutor([60, 64, 67], hand)
      const thumb = chord.find((n) => n.finger === 1)!
      for (const notes of [chord, [thumb], [chord.find((n) => n.finger === 3)!]]) {
        const motion = new FingerMotion()
        motion.update({ ...layout, notes, held: notes.map((n) => n.midi) }, 0)
        const rest = handPose(hand, notes, [], layout)!
        for (const time of [0, 45, 155]) {
          const pose = applyTouches(rest, rest, motion.sample(time).touches, layout.keyW)
          model.update(pose, layout.keyW, layout.height)
          segments.forEach((length, i) => {
            expect(bones[i + 1].position.distanceTo(bones[i + 2].position)).toBeCloseTo(length, 6)
          })
          const extension = bones[1].position.distanceTo(bones[4].position) / reach
          expect(extension).toBeLessThan(0.92)
          if (notes.includes(thumb)) {
            expect(bones[4].getWorldPosition(new Vector3()).x).toBeCloseTo(
              layout.centers.get(thumb.midi)! * layout.keyW,
              1
            )
          }
        }
      }
    }
    model.dispose()
  })

  it("folds the thumb under a planted finger without shrinking the hand", async () => {
    const { model, bones } = await loadRig()
    const run = [0, 2, 4, 5, 7, 9, 11, 12]
    const fingers = [1, 2, 3, 1, 2, 3, 4, 5]
    const world = (id: number) => bones[id].getWorldPosition(new Vector3())
    for (const hand of ["right", "left"] as const) {
      const steps = hand === "right" ? run : run.toReversed()
      const sign = hand === "right" ? 1 : -1
      const guide = (index: number) => scaleTutor(hand, 60, steps, fingers, index)
      const rest = handPose(hand, guide(0), [], layout)!
      // Explicit scale rests keep the thumb free to tuck; other rests stay planted.
      expect(rest.tips[0].free).toBe(0)
      expect(handPose(hand, guide(2), [], layout)!.tips[0].free).toBe(1)
      model.update(rest, layout.keyW, layout.height)
      const size = model.mesh.scale.clone()
      const wrist = world(0)
      const base = world(4)
      const prepare = handPose(hand, guide(2), [], layout)!
      model.update(prepare, layout.keyW, layout.height)
      const halfway = world(4)
      expect((halfway.x - base.x) * sign).toBeGreaterThan(layout.keyW * 0.6)
      const note = guide(2)[0]
      const held = [note.midi]
      const pass = handPose(hand, [note], held, layout, { notes: guide(3), held })!
      model.update(pass, layout.keyW, layout.height)
      expect(model.mesh.scale).toEqual(size)
      expect((world(4).x - halfway.x) * sign).toBeGreaterThan(layout.keyW)
      expect((world(0).x - wrist.x) * sign).toBeGreaterThan(layout.keyW)
      expect(world(14).x).toBeCloseTo(layout.centers.get(note.midi)! * layout.keyW, 1)
      expect(bones[4].position.z).toBeLessThan(bones[12].position.z)
    }
    model.dispose()
  })

  it("pivots over the thumb on the way back, keeping it on its key", async () => {
    const { model, bones } = await loadRig()
    for (const hand of ["right", "left"] as const) {
      const thumb = { hand, finger: 1, midi: 65 }
      const next = { hand, finger: 3, midi: hand === "right" ? 64 : 67 }
      const pose = handPose(hand, [thumb], [65], layout, { notes: [next], held: [65] })!
      model.update(pose, layout.keyW, layout.height)
      const x = bones[4].getWorldPosition(new Vector3()).x
      expect(x).toBeCloseTo(3.5 * layout.keyW, 1)
      const middle = bones[14].getWorldPosition(new Vector3()).x
      expect(middle).toBeCloseTo(layout.centers.get(next.midi)! * layout.keyW, 1)
      expect(pose.tips[2].lift).toBeGreaterThan(pose.tips[0].lift)
    }
    model.dispose()
  })

  it("rolls toward the loaded side and bends the wrist relative to the forearm", async () => {
    const { model, bones } = await loadRig()
    const notes = chordTutor([60, 64, 67])
    const press = (note: TutorNote) => {
      const motion = new FingerMotion()
      motion.update({ ...layout, notes, held: [note.midi] }, 0)
      const rest = handPose("right", notes, [], layout)!
      model.update(
        applyTouches(rest, rest, motion.sample(150).touches, layout.keyW),
        layout.keyW,
        layout.height
      )
      expect(bones[note.finger * 5 - 1].getWorldPosition(new Vector3()).x).toBeCloseTo(
        layout.centers.get(note.midi)! * layout.keyW,
        1
      )
      return {
        tilt: bones[21].position.z - bones[6].position.z,
        bend: bones[0].quaternion.clone().invert().multiply(bones[11].quaternion),
      }
    }
    const thumb = press(notes[0])
    const pinky = press(notes[2])
    expect(thumb.tilt).toBeGreaterThan(pinky.tilt)
    expect(thumb.bend.angleTo(pinky.bend)).toBeGreaterThan(0.05)
    model.dispose()
  })

  it("hits exact white and offset black key centers and depresses the correct finger", () => {
    const notes = chordTutor([60, 63, 67], "left")
    const pose = handPose("left", notes, [63], layout)!
    expect(pose.tips).toHaveLength(5)
    expect(pose.tips[4].x).toBe(16)
    expect(pose.tips[2].x).toBeCloseTo(67.2)
    expect(pose.tips[2].y).toBeLessThan(layout.height * 0.62)
    expect(pose.tips[2].lift).toBe(0)
    expect(pose.tips[0].lift).toBeGreaterThan(0)
    expect(handPose("right", notes, [], layout)).toBeNull()
    expect(handPose("left", notes, [], { ...layout, centers: new Map() })).toBeNull()
  })

  it("keeps the whole right hand over C–G for postura melody cues instead of curling into a fist on E–B", async () => {
    const { model, bones } = await loadRig()
    const centers = new Map(
      Array.from({ length: 29 }, (_, i) => i + 48)
        .filter((m) => [0, 2, 4, 5, 7, 9, 11].includes(m % 12))
        .map((m, i) => [m, i + 0.5])
    )
    const keyboard = { ...layout, centers, keyW: 40, height: 144 }
    const c4 = centers.get(60)!
    const g4 = centers.get(67)!
    const motion = new FingerMotion()
    for (const [midi, finger] of [
      [60, 1],
      [62, 2],
      [64, 3],
    ] as const) {
      const notes = melodyTutor([{ hand: "right", midi, finger, at: 0, dur: 1 }], 0, true)
      const frame = { ...keyboard, notes, held: [] }
      motion.update(frame, finger * 500)
      const sample = motion.sample(finger * 500 + 180)
      const pose = handPose("right", sample.notes, [], frame, frame)!
      // Melody cues must not mark missing fingers free (that fist-curled the hand).
      expect(pose.tips.every((t) => t.free === 0)).toBe(true)
      expect(pose.tips[0].x / keyboard.keyW).toBeGreaterThanOrEqual(c4 - 0.35)
      expect(pose.tips[4].x / keyboard.keyW).toBeLessThanOrEqual(g4 + 0.35)
      model.update(applyTouches(pose, pose, sample.touches, keyboard.keyW), keyboard.keyW, keyboard.height)
      model.mesh.updateMatrixWorld(true)
      const tip = (id: number) => bones[id].getWorldPosition(new Vector3())
      expect(tip(finger * 5 - 1).x).toBeCloseTo(centers.get(midi)! * keyboard.keyW, 1)
      // No detached tentacle: every fingertip stays inside the C–G playing span.
      for (const id of [4, 9, 14, 19, 24]) {
        const x = tip(id).x / keyboard.keyW
        expect(x).toBeGreaterThanOrEqual(c4 - 0.5)
        expect(x).toBeLessThanOrEqual(g4 + 0.5)
      }
      // Palm follows the tips (not parked a fourth to the right on E–B).
      expect(model.mesh.position.x / keyboard.keyW).toBeGreaterThanOrEqual(c4)
      expect(model.mesh.position.x / keyboard.keyW).toBeLessThanOrEqual(g4)
    }
    model.dispose()
  })

  it("places both versions of D-flat major over the same three keys, including both black keys", async () => {
    const { model, bones } = await loadRig()
    for (const hand of ["left", "right"] as const) {
      const notes = chordTutor([61, 65, 68], hand)
      for (const [keyW, height] of [
        [17, 78],
        [38, 140],
      ]) {
        const pose = handPose(hand, notes, [], { ...layout, keyW, height })!
        model.update(pose, keyW, height)
        model.mesh.updateMatrixWorld(true)
        for (const { midi, finger } of notes) {
          const tip = bones[finger * 5 - 1].getWorldPosition(new Vector3())
          expect(tip.x).toBeCloseTo(layout.centers.get(midi)! * keyW, 1)
          expect(-tip.y).toBeLessThanOrEqual(height * (midi === 65 ? 1 : 0.62))
          expect(-tip.y).toBeGreaterThan(height * (midi === 65 ? 0.62 : 0.4))
        }
      }
    }
    model.dispose()
  })

  it("arches the knuckles above the wrist and bends the fingertips down to play", async () => {
    const { model, bones } = await loadRig()
    for (const keys of [
      [60, 64, 67],
      [61, 65, 68],
      [63, 67, 70, 72],
    ]) {
      for (const hand of ["left", "right"] as const) {
        const notes = chordTutor(keys, hand)
        const phone = { ...layout, keyW: 17, height: 78 }
        const pose = handPose(hand, notes, keys, phone)!
        model.update(pose, phone.keyW, phone.height)
        // Joint positions are in the key plane before the camera rotation.
        const joint = (i: number) => bones[i].position
        expect(joint(0).z).toBeGreaterThan(0)
        expect(joint(11).z).toBeGreaterThan(joint(0).z)
        for (const { finger } of notes) {
          if (finger === 1) continue
          const tip = finger * 5 - 1
          const first = joint(tip - 2)
            .clone()
            .sub(joint(tip - 3))
          const second = joint(tip - 1)
            .clone()
            .sub(joint(tip - 2))
          expect(first.angleTo(second)).toBeGreaterThan(0.3)
          expect(joint(tip - 1).z).toBeGreaterThan(joint(tip).z)
        }
      }
    }
    model.dispose()
  })

  it("keeps both skin meshes finite and mirrored for a split chord", async () => {
    const notes = chordTutor([60, 64, 67, 74])
    const { model, bones } = await loadRig()
    for (const hand of ["left", "right"] as const) {
      const pose = handPose(hand, notes, [], layout)!
      model.update(pose, layout.keyW, layout.height)
      model.mesh.updateMatrixWorld(true)
      expect(Math.sign(model.mesh.scale.x)).toBe(hand === "left" ? -1 : 1)
      for (const bone of bones) {
        expect(bone.matrixWorld.elements.every(Number.isFinite)).toBe(true)
      }
      const tip = bones[hand === "left" ? 24 : 4].getWorldPosition(new Vector3())
      expect(tip.x).toBeCloseTo(pose.tips[hand === "left" ? 4 : 0].x, 1)
    }
    model.dispose()
  })
})
