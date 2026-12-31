import { DirectionalLight, type Group, HemisphereLight, OrthographicCamera, Scene, WebGLRenderer } from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"

import { reducedMotion } from "@/lib/motion"
import { onNote } from "@/store/input"
import { createHand } from "./hand"
import { applyTouches, FingerMotion, fingertipTravel, type Frame, keyTravel } from "./motion"
import { handPose, type Pose } from "./pose"

export function interpolate(from: Pose, to: Pose, t: number, keyW: number): Pose {
  const lerp = (a: number, b: number) => a + (b - a) * t
  const arc = Math.sin(Math.PI * t)
  const travel = Math.abs(to.center - from.center) / keyW
  const move = Math.min(1, travel / 2) * arc
  const turn = Math.max(from.tuck, to.tuck)
  return {
    ...to,
    center: lerp(from.center, to.center),
    span: lerp(from.span, to.span),
    tuck: lerp(from.tuck, to.tuck),
    tips: to.tips.map((tip, i) => {
      const a = from.tips[i]
      const thumb = i === 0
      const lift = (thumb ? 0.24 * (1 - turn) : 0.55 + 0.32 * turn) * move
      return {
        x: lerp(a.x, tip.x),
        y: lerp(a.y, tip.y) - (thumb ? 0 : 0.14 * keyW * move),
        lift: lerp(a.lift, tip.lift) + lift,
        keyHeight: lerp(a.keyHeight, tip.keyHeight),
        free: lerp(a.free, tip.free),
      }
    }),
  }
}

function samePose(a: Pose | null, b: Pose | null) {
  if (!a || !b) return a === b
  if (a.center !== b.center || a.span !== b.span || a.tuck !== b.tuck) return false
  return a.tips.every((tip, i) => {
    const other = b.tips[i]
    return (
      tip.x === other.x &&
      tip.y === other.y &&
      tip.lift === other.lift &&
      tip.free === other.free &&
      tip.keyHeight === other.keyHeight
    )
  })
}

let template: Promise<Group> | undefined

function loadHand() {
  template ??= new GLTFLoader()
    .loadAsync("/models/hand/right.glb")
    .then((gltf) => gltf.scene)
    .catch((error) => {
      template = undefined
      throw error
    })
  return template
}

/** Transparent orthographic layer. One world unit is a CSS pixel on the underlying piano. */
export async function createRenderer(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true })
  if (!context) return null
  const handModel = await loadHand()
  if (!canvas.isConnected || context.isContextLost()) return null
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const camera = new OrthographicCamera(0, 1, 0, -1, 1, 2000)
  camera.position.z = 1000
  const scene = new Scene()
  const light = new DirectionalLight(0xfff9f8, 2.0)
  light.position.set(-5, 3.25, 3.8)
  const rim = new DirectionalLight(0xc6eaff, 2.3)
  rim.position.set(5, 3, -2)
  scene.add(light, rim, new HemisphereLight(0xe8f3ff, 0x8893ad, 1.28))

  const models = (["left", "right"] as const).map((hand) => {
    const model = createHand(handModel)
    model.mesh.visible = false
    scene.add(model.mesh)
    return {
      hand,
      model,
      from: null as Pose | null,
      pose: null as Pose | null,
      target: null as Pose | null,
      start: 0,
    }
  })
  let raf = 0
  let frame: Frame | null = null
  let width = 0
  let height = 0
  const motion = new FingerMotion()
  const keys = new Map<number, HTMLElement>()
  const pressed = new Map<number, HTMLElement | null>()

  function releaseKey(midi: number) {
    keys.get(midi)?.style.removeProperty("--key-depth")
    pressed.get(midi)?.style.removeProperty("transform")
    pressed.delete(midi)
  }

  function draw(now: number, resized = false) {
    raf = 0
    if (!frame) return
    const immediate = reducedMotion()
    const { notes, touches } = motion.sample(now, immediate)
    let moving = touches.some((t) => t.moving)
    let dirty = resized || touches.length > 0 || pressed.size > 0
    for (const midi of pressed.keys()) {
      if (!touches.some((t) => t.midi === midi)) releaseKey(midi)
    }
    for (const { midi, pressure, lift } of touches) {
      const key = keys.get(midi)
      if (!key) continue
      const depth = keyTravel(frame.keyW) * pressure
      key.style.setProperty("--key-depth", `${depth}px`)
      const badge = canvas.parentElement!.querySelector<HTMLElement>(`[data-contact="${midi}"]`)
      const offset = Math.max(-keyTravel(frame.keyW), fingertipTravel(frame.keyW, pressure, lift))
      badge?.style.setProperty("transform", `translateY(${offset}px) scale(${1 - pressure * 0.09})`)
      pressed.set(midi, badge)
    }
    for (const item of models) {
      const next = handPose(item.hand, notes, [], frame, frame)
      if (resized || !samePose(item.target, next)) {
        dirty = true
        item.start = now
        item.from = resized ? null : item.pose
        item.target = next
      }
      const to = item.target
      item.model.mesh.visible = !!to
      if (!to) {
        item.pose = null
        continue
      }
      const duration = 130 + 58 * Math.max(item.from?.tuck ?? 0, to.tuck)
      const t = immediate || !item.from ? 1 : Math.min(1, Math.max(0, (now - item.start) / duration))
      moving ||= t < 1
      dirty ||= item.pose !== item.target
      if (!dirty) continue
      item.pose = item.from && t < 1 ? interpolate(item.from, to, t * t * (3 - 2 * t), frame.keyW) : to
      item.model.update(applyTouches(item.pose, to, touches, frame.keyW), frame.keyW, frame.height)
    }
    if (dirty) renderer.render(scene, camera)
    if (moving) wake()
  }

  function wake() {
    if (!raf) raf = requestAnimationFrame(draw)
  }

  const unsubscribe = onNote((event) => {
    motion.input(event)
    wake()
  })

  function update(next: Frame) {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    const resized = width !== w || height !== h || frame?.keyW !== next.keyW || frame?.height !== next.height
    const layoutChanged = frame?.centers !== next.centers
    frame = next
    if (!w || h <= next.height) return
    if (layoutChanged) {
      for (const midi of pressed.keys()) releaseKey(midi)
      keys.clear()
      canvas
        .closest(".piano-bed")
        ?.querySelectorAll<HTMLElement>("[data-midi]")
        .forEach((el) => {
          keys.set(Number(el.dataset.midi), el)
        })
    }
    if (resized) {
      width = w
      height = h
      renderer.setSize(w, h, false)
      camera.right = w
      camera.bottom = -h
      camera.updateProjectionMatrix()
    }

    const now = performance.now()
    motion.update(next, now)
    if (resized) {
      cancelAnimationFrame(raf)
      draw(now, true)
    } else wake()
  }
  const observer = new ResizeObserver(() => {
    if (frame) update(frame)
  })
  observer.observe(canvas)
  return {
    update,
    dispose() {
      observer.disconnect()
      unsubscribe()
      for (const midi of pressed.keys()) releaseKey(midi)
      cancelAnimationFrame(raf)
      for (const { model } of models) model.dispose()
      renderer.dispose()
    },
  }
}
