import { HandLandmarker } from "@mediapipe/tasks-vision"
import wasmLoaderPath from "@mediapipe/tasks-vision/vision_wasm_module_internal.js?url"
import wasmBinaryPath from "@mediapipe/tasks-vision/vision_wasm_module_internal.wasm?url"
import type { Frame } from "./analysis"

// Restrict this worker (including the SDK's metrics client) to local, read-only
// assets. No change to the window's fetch or any other part of the application.
const read = globalThis.fetch.bind(globalThis)
globalThis.fetch = async (input, options) => {
  const request = new Request(input, options)
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin)
    throw new Error("O rastreador de mãos só pode ler recursos locais.")
  return read(request, { redirect: "error" })
}

async function start() {
  const detector = await HandLandmarker.createFromOptions(
    { wasmLoaderPath, wasmBinaryPath, crossOriginStorage: false },
    {
      baseOptions: {
        modelAssetPath: import.meta.env.BASE_URL + "models/hand-landmarker/hand_landmarker.task",
        delegate: "CPU",
      },
      runningMode: "VIDEO",
      numHands: 2,
      minHandDetectionConfidence: 0.65,
      minTrackingConfidence: 0.55,
      minHandPresenceConfidence: 0.65,
    }
  )
  self.onmessage = ({ data }: { data: { image: ImageBitmap; time: number } }) => {
    const { image, time } = data
    try {
      const result = detector.detectForVideo(image, time)
      const frame: Frame = {
        time,
        hands: result.landmarks.map((points, i) => ({ points, world: result.worldLandmarks[i] })),
      }
      self.postMessage({ frame })
    } catch (error) {
      console.error(error)
      self.postMessage({ error: true })
    } finally {
      image.close()
    }
  }
  self.postMessage({ ready: true })
}
start().catch((error) => {
  console.error(error)
  self.postMessage({ error: true })
})
