import type { Frame } from "./analysis"

/** One in-flight frame, no video queue. All timestamps are on the same
 * performance clock as the MIDI judge, before image transfer and inference. */
export function trackHands(stream: MediaStream, onFrame: (frame: Frame) => void, fail: (message: string) => void) {
  const worker = new Worker(new URL("./hands.worker.ts", import.meta.url), { type: "module" })
  const video = document.createElement("video")
  video.muted = true
  video.playsInline = true
  video.srcObject = stream
  let closed = false,
    ready = false,
    busy = false,
    animation = 0
  let lastTime = -1,
    lastVideo = -1
  const error = () => {
    if (!closed)
      fail("Não consegui iniciar o rastreamento. Confira se o navegador suporta WebGL 2 e tente novamente.")
  }
  const ended = () => {
    if (!closed) fail("A câmera foi desconectada. Escolha outra câmera ou continue sem ela.")
  }
  const missingVideo = () => {
    if (!closed) fail("A câmera abriu, mas não enviou imagens. Confira a conexão ou escolha outra câmera.")
  }
  const [track] = stream.getVideoTracks()
  track.addEventListener("ended", ended)
  let watchdog = window.setTimeout(() => (video.readyState < 2 ? missingVideo() : error()), 30000)
  worker.onerror = error
  worker.onmessage = ({ data }: { data: { ready?: boolean; error?: boolean; frame?: Frame } }) => {
    if (closed) return
    if (data.error) {
      error()
      return
    }
    if (data.ready) ready = true
    if (data.frame) {
      busy = false
      window.clearTimeout(watchdog)
      watchdog = window.setTimeout(() => (busy ? error() : missingVideo()), 8000)
      onFrame(data.frame)
    }
  }
  function tick() {
    if (closed) return
    animation = requestAnimationFrame(tick)
    const time = performance.now()
    if (busy || !ready || video.readyState < 2 || video.currentTime === lastVideo || time - lastTime < 32) return
    busy = true
    lastTime = time
    lastVideo = video.currentTime
    createImageBitmap(video)
      .then((image) => {
        if (closed) image.close()
        else worker.postMessage({ image, time }, [image])
      })
      .catch(error)
  }
  video.play().then(tick, missingVideo)
  return () => {
    closed = true
    cancelAnimationFrame(animation)
    window.clearTimeout(watchdog)
    track.removeEventListener("ended", ended)
    worker.terminate()
    video.pause()
    video.srcObject = null
    stream.getTracks().forEach((t) => t.stop())
  }
}
