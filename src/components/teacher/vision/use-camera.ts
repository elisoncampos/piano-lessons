import { useCallback, useEffect, useRef, useState } from "react"
import { trackHands } from "@/lib/vision/tracker"
import type { Frame } from "@/lib/vision/analysis"
import type { Calibration } from "@/lib/vision/keyboard"

function message(err: unknown) {
  if (err instanceof DOMException) {
    if (err.name === "NotAllowedError")
      return "O navegador bloqueou a câmera. Libere o acesso nas permissões do site para tentar de novo."
    if (err.name === "NotFoundError") return "Nenhuma câmera disponível. Conecte uma webcam e tente de novo."
    if (err.name === "NotReadableError")
      return "A câmera pode estar em uso em outro aplicativo. Feche-o e tente novamente."
  }
  return "Não consegui abrir a câmera. Você pode continuar praticando sem ela."
}

export function useCamera() {
  const [editing, setEditing] = useState(false)
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [error, setError] = useState("")
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [loading, setLoading] = useState(false)
  const [calibration, setCalibration] = useState<Calibration | null>(null)
  const [hands, setHands] = useState<number | null>(null)
  const frames = useRef<Frame[]>([])
  const cleanup = useRef<(() => void) | null>(null)
  const generation = useRef(0)

  const dispose = useCallback(() => {
    generation.current++
    cleanup.current?.()
    cleanup.current = null
    frames.current = []
  }, [])
  const stop = useCallback(
    (reason = "") => {
      dispose()
      setEditing(false)
      setStream(null)
      setCalibration(null)
      setHands(null)
      setLoading(false)
      setError(reason)
    },
    [dispose]
  )
  useEffect(() => {
    const hide = () => {
      if (document.hidden && cleanup.current) stop("Câmera desligada ao sair da aba.")
    }
    const leave = () => stop()
    document.addEventListener("visibilitychange", hide)
    window.addEventListener("pagehide", leave)
    return () => {
      dispose()
      document.removeEventListener("visibilitychange", hide)
      window.removeEventListener("pagehide", leave)
    }
  }, [dispose, stop])

  async function start(deviceId?: string) {
    dispose()
    setError("")
    setLoading(true)
    setHands(null)
    setStream(null)
    setCalibration(null)
    const ticket = generation.current
    const current = () => ticket === generation.current
    const fail = (why: string) => {
      if (!current()) return
      dispose()
      setStream(null)
      setCalibration(null)
      setHands(null)
      setLoading(false)
      setError(why)
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
      fail("Para usar a câmera, abra o app por HTTPS ou em localhost.")
      return
    }
    try {
      const feed = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30, max: 60 },
          ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
        },
      })
      const release = () => feed.getTracks().forEach((t) => t.stop())
      if (!current() || document.hidden) {
        release()
        if (current()) stop()
        return
      }
      cleanup.current = release
      setStream(feed)
      setLoading(false)
      void navigator.mediaDevices
        .enumerateDevices()
        .then((list) => {
          if (current()) setDevices(list.filter((d) => d.kind === "videoinput"))
        })
        .catch(() => {})
      let lastUpdate = -Infinity
      cleanup.current = trackHands(
        feed,
        (frame) => {
          if (!current()) return
          frames.current = frames.current.filter((f) => frame.time - f.time < 700).concat(frame)
          if (frame.time - lastUpdate >= 250) {
            lastUpdate = frame.time
            setHands(frame.hands.length)
          }
        },
        fail
      )
    } catch (e) {
      fail(message(e))
    }
  }
  return {
    editing,
    devices,
    stream,
    loading,
    error,
    hands,
    frames,
    calibration,
    start,
    stop,
    open: () => setEditing(true),
    cancel: () => {
      if (calibration && stream) setEditing(false)
      else stop()
    },
    apply: (value: Calibration) => {
      frames.current = []
      setCalibration(value)
      setEditing(false)
    },
  }
}
export type Camera = ReturnType<typeof useCamera>
