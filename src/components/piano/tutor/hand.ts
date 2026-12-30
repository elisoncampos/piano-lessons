import { type Group, MathUtils, MeshStandardMaterial, Quaternion, type SkinnedMesh, Vector3 } from "three"
import { clone } from "three/addons/utils/SkeletonUtils.js"

import type { Pose } from "./pose"

const { clamp } = MathUtils
const X = new Vector3(1, 0, 0)
const Y = new Vector3(0, 1, 0)
const Z = new Vector3(0, 0, 1)
// A slight view from the thumb side reveals the bend of the finger joints.
const yaw = 0.115
const tilt = 0.135
const depthScale = 0.78
const restReach = [0, 0.54, 0.6, 0.5, 0.51]
// WebXR generic-hand has independent joint frames (all siblings). Put the
// back of the hand toward the camera, the fingers up and the thumb on the left.
const orientation = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 1).normalize(), Math.PI)
const chains = [
  [1, 2, 3, 4],
  [6, 7, 8, 9],
  [11, 12, 13, 14],
  [16, 17, 18, 19],
  [21, 22, 23, 24],
]

/** Bend in the finger's own plane, with a smaller bend at the distal joint. */
function curl(start: Vector3, target: Vector3, lengths: number[], thumbPlane?: Vector3) {
  const [a, b, c] = lengths
  const axis = target.clone().sub(start)
  const distance = axis.length()
  axis.normalize()
  // Keep the middle joints between their neighbours when a fingertip bends
  // back to a white key between two extended fingers on black keys.
  const up = thumbPlane ?? new Vector3(clamp(axis.x * 0.28, -0.11, 0.11), -axis.z, axis.y)
  up.addScaledVector(axis, -axis.dot(up)).normalize()
  // Open the last joint when reaching back from black to white, keeping the
  // last phalanx directed down into the key rather than curling under it.
  const limit = clamp(0.35 + axis.y * 0.56, 0.2, 0.66)
  const bend = thumbPlane
    ? clamp((a + b + c - distance) * 0.032, 0.16, 0.35)
    : clamp((a + b + c - distance) * 0.04, 0.185, limit)
  const end = Math.sqrt(b * b + c * c + 2 * b * c * Math.cos(bend))
  const d = clamp(distance, Math.abs(a - end) + 0.01, a + end - 0.01)
  const angle = Math.acos(clamp((a * a + d * d - end * end) / (2 * a * d), -1, 1))
  const joint = start
    .clone()
    .addScaledVector(axis, a * Math.cos(angle))
    .addScaledVector(up, a * Math.sin(angle))
  const angle2 =
    Math.atan2(-a * Math.sin(angle), d - a * Math.cos(angle)) +
    Math.atan2(c * Math.sin(bend), b + c * Math.cos(bend))
  const distal = joint
    .clone()
    .addScaledVector(axis, b * Math.cos(angle2))
    .addScaledVector(up, b * Math.sin(angle2))
  return [start, joint, distal, start.clone().addScaledVector(axis, d)]
}

/** Pose a copy of the WebXR skeleton in millimetres. The skin and bind matrices stay intact. */
export function createHand(template: Group) {
  const mesh = clone(template)
  const skin = mesh.getObjectByProperty("isSkinnedMesh", true) as SkinnedMesh
  // The loader caches a single template. Each renderer owns its GPU buffers.
  skin.geometry = skin.geometry.clone()
  skin.frustumCulled = false
  const material = new MeshStandardMaterial({ roughness: 0.52 })
  skin.material = material
  const bones = skin.skeleton.bones
  const bind = bones.map((bone) => ({ p: bone.position.clone(), q: bone.quaternion.clone() }))
  // WebXR cuts the mesh diagonally just behind the wrist. Extend that last
  // wrist-weighted strip along the forearm so the joint can visibly flex.
  const vertices = skin.geometry.getAttribute("position")
  const wrist = bind[0].p
  for (let i = 0; i < vertices.count; i++) {
    const along = vertices.getY(i) - wrist.y + 0.4 * (vertices.getX(i) - wrist.x)
    if (along > 0) vertices.setY(i, vertices.getY(i) + along * 5.5)
  }
  skin.geometry.computeVertexNormals()
  const lengths = chains.map((chain) =>
    chain.slice(1).map((id, i) => bind[id].p.distanceTo(bind[chain[i]].p) * 1000)
  )
  // Leave a millimetre of slack so no joint locks in full extension.
  const reaches = lengths.map(([a, b, c]) => a + b + c - 1)
  const center = bind[11].p

  function update(
    { hand, tips, center: origin, span, tuck, load, balance }: Pose,
    keyW: number,
    height: number
  ) {
    const sign = hand === "right" ? 1 : -1
    material.color.setHex(hand === "right" ? 0xc0def7 : 0xffcf9a)
    const scale = keyW / clamp(25 - (span - 4) * 1.7, 18.5, 26)
    mesh.position.set(origin, -height, 0)
    mesh.scale.set(1000 * scale * sign, 1000 * scale * depthScale, 1000 * scale)
    mesh.quaternion.setFromAxisAngle(X, tilt).multiply(new Quaternion().setFromAxisAngle(Y, sign * yaw))

    const thumbHigh = tips[0].keyHeight / 10
    // Roll towards the loaded side, flex as the hand settles and lead a
    // thumb turn with the wrist. These rotations happen before solving IK
    // so the supporting fingertips can stay planted in keyboard space.
    const lean = 0.065 - 0.16 * thumbHigh + 0.23 * tuck + 0.086 * balance
    const pitch = 0.37 + 0.09 * thumbHigh + 0.057 * load - 0.095 * tuck
    const roll = 0.145 * balance - 0.11 * tuck
    const basis = new Quaternion()
      .setFromAxisAngle(Z, lean)
      .multiply(new Quaternion().setFromAxisAngle(X, pitch))
      .multiply(new Quaternion().setFromAxisAngle(Y, roll))
      .multiply(orientation)
    const joints = bind.map(({ p }) => p.clone().sub(center).multiplyScalar(1000).applyQuaternion(basis))

    // Opposition starts at the saddle joint. The little-finger side cups
    // toward the thumb as the palm closes, and opens on wide chords.
    joints[1].add(new Vector3(6 + 4 * tuck, 3 + thumbHigh * 7 - 6 * tuck, -4 * tuck))
    const cup = clamp((5.5 - span) * 0.25 + 0.6 * tuck + 0.12 * load, 0, 1)
    joints[16].add(new Vector3(-1.2 * cup, 0, -2 * cup))
    joints[21].add(new Vector3(-4 * cup, 1.5 * cup, -5.5 * cup))
    const thumbPlane = new Vector3(-0.36 - 0.29 * tuck, 0.12 - 0.3 * tuck, 0.85 - 0.4 * tuck)
    // Solve in keyboard space. Invert the oblique view at each fingertip's
    // individual height so it continues to project onto the centre of its key.
    const targets = tips.map((tip) => {
      const z = tip.keyHeight + tip.lift * 10
      const x = (((tip.x - origin) * sign) / scale - Math.sin(yaw) * z) / Math.cos(yaw)
      const projectedY = (height - tip.y) / (scale * depthScale)
      const y = (projectedY + Math.sin(tilt) * (z * Math.cos(yaw) - x * Math.sin(yaw))) / Math.cos(tilt)
      return new Vector3(x, y, z)
    })

    // An idle thumb rests just outside the index, close to the lip of the
    // key. It must not pull the palm back to reach an imaginary contact.
    const relaxed = tips[0].free * (1 - tuck)
    targets[0].x += clamp(targets[1].x - targets[0].x - 16, 0, 9) * relaxed
    targets[0].y -= 11 * relaxed

    // Raise the knuckles above the wrist, settling the hand on wide stretches.
    let raise = 64 - Math.max(0, span - 4) * 2.5 + 3 * tuck - 3.5 * load
    let advance = -26
    for (const [i, [id]] of chains.entries()) {
      const base = joints[id]
      const dx = targets[i].x - base.x
      const yz = Math.sqrt(Math.max(0, reaches[i] ** 2 - dx ** 2))
      raise = Math.min(raise, targets[i].z - base.z + yz * 0.93)
    }
    // Move the palm toward the keys before straightening the thumb.
    // Allow extra reach on black keys and widely spaced notes.
    const thumbSlack = clamp(14 - (span - 4) * 3 - 9 * thumbHigh - 3 * tuck, 2, 14)
    for (const [i, [id]] of chains.entries()) {
      const base = joints[id]
      const dx = targets[i].x - base.x
      const dz = targets[i].z - base.z - raise
      const slack = i === 0 ? thumbSlack : 1.5
      const reach = Math.sqrt(Math.max(0, (reaches[i] - slack) ** 2 - dx ** 2 - dz ** 2))
      advance = Math.max(advance, targets[i].y - base.y - reach)
    }

    for (const [i, bone] of bones.entries()) {
      joints[i].y += advance
      joints[i].z += raise
      bone.position.copy(joints[i]).multiplyScalar(0.001)
      bone.quaternion.copy(basis).multiply(bind[i].q)
    }
    // The forearm follows the roll but stays close to level as the palm
    // pitches, leaving the bend at the wrist instead of turning a rigid glove.
    bones[0].quaternion
      .setFromAxisAngle(Z, lean * 0.3)
      .multiply(new Quaternion().setFromAxisAngle(X, pitch * 0.22))
      .multiply(new Quaternion().setFromAxisAngle(Y, roll * 0.85))
      .multiply(orientation)
      .multiply(bind[0].q)
    for (const [i, chain] of chains.entries()) {
      if (tips[i].free && i !== 0) {
        const rest = joints[chain[0]].y + reaches[i] * restReach[i] - thumbHigh * (i === 1 ? 14 : 9)
        targets[i].y = MathUtils.lerp(targets[i].y, rest, tips[i].free)
      }
      const pose = curl(joints[chain[0]], targets[i], lengths[i], i === 0 ? thumbPlane : undefined)
      const rotation = new Quaternion()
      chain.forEach((id, j) => {
        if (j < 3) {
          const before = joints[chain[j + 1]].clone().sub(joints[id]).normalize()
          const after = pose[j + 1].clone().sub(pose[j]).normalize()
          rotation.setFromUnitVectors(before, after)
          if (i === 0) {
            // Roll the pad inward as the metacarpal turns under the index.
            rotation.premultiply(new Quaternion().setFromAxisAngle(after, -0.16 - 0.46 * tuck))
          }
        }
        bones[id].position.copy(pose[j]).multiplyScalar(0.001)
        bones[id].quaternion.premultiply(rotation)
      })
    }
  }
  return {
    mesh,
    update,
    dispose() {
      skin.geometry.dispose()
      skin.skeleton.dispose()
      material.dispose()
    },
  }
}
