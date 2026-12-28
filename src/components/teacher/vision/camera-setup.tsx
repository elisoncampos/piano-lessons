import { CameraIcon, CheckIcon, LoaderCircleIcon, PowerIcon, ScanLineIcon, Undo2Icon, XIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { isBlack, midiLabel } from "@/lib/music/notes"
import { tips } from "@/lib/vision/analysis"
import { calibrate, keyOutline, type Point, type Range } from "@/lib/vision/keyboard"
import { onNote } from "@/store/input"
import { keyboardRange, useSettings } from "@/store/settings"
import { useHasMidi } from "@/hooks/use-has-midi"
import type { Camera } from "./use-camera"

const edges = [
  [0, 1, 2, 3, 4],
  [0, 5, 6, 7, 8],
  [5, 9, 10, 11, 12],
  [9, 13, 14, 15, 16],
  [13, 17, 18, 19, 20],
  [17, 0],
]

export function Preview({ camera }: { camera: Camera }) {
  const video = useRef<HTMLVideoElement>(null)
  const skeleton = useRef<HTMLCanvasElement>(null)
  const { stream, frames } = camera
  useEffect(() => {
    const player = video.current!,
      layer = skeleton.current!
    player.srcObject = stream
    const ctx = layer.getContext("2d")!
    let last = -1
    const timer = window.setInterval(() => {
      const frame = frames.current.at(-1)
      if (!frame || frame.time === last) return
      last = frame.time
      const w = (layer.width = player.videoWidth),
        h = (layer.height = player.videoHeight)
      ctx.lineWidth = Math.max(2, w / 400)
      ctx.strokeStyle = "#5eead4"
      ctx.fillStyle = "#fde68a"
      for (const { points } of frame.hands) {
        for (const chain of edges) {
          ctx.beginPath()
          for (const j of chain) ctx.lineTo(points[j].x * w, points[j].y * h)
          ctx.stroke()
        }
        for (const j of tips) {
          ctx.beginPath()
          ctx.arc(points[j].x * w, points[j].y * h, w / 165, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }, 50)
    return () => {
      clearInterval(timer)
      player.srcObject = null
    }
  }, [stream, frames])
  return (
    <>
      <video
        muted
        playsInline
        autoPlay
        ref={video}
        aria-label="Prévia do teclado"
        className="block max-h-[44svh] max-w-full"
      />
      <canvas ref={skeleton} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
    </>
  )
}

const pointList = (ps: Point[]) => ps.map((p) => p.x * 1000 + "," + p.y * 600).join(" ")
const white = Array.from({ length: 88 }, (_, i) => i + 21).filter((n) => !isBlack(n))

function Corners({ camera }: { camera: Camera }) {
  const { keyboardSize, notation } = useSettings()
  const midi = useHasMidi()
  const [range, setRange] = useState<Range>(camera.calibration?.range ?? keyboardRange(keyboardSize))
  const [low, high] = range
  const [corners, setCorners] = useState<Point[]>(camera.calibration?.corners ?? [])
  const [listen, setListen] = useState<number[] | null>(null)
  const cal = calibrate(corners, range)
  const name = (n: number) => midiLabel(n, notation)
  const ready = camera.hands !== null
  const prompts = [
    "Canto do fundo de " + name(low) + " no lado grave",
    "Canto do fundo de " + name(high) + " no lado agudo",
    "Canto da frente de " + name(high) + " no lado agudo",
    "Canto da frente de " + name(low) + " no lado grave",
  ]
  useEffect(() => {
    if (!listen) return
    return onNote((e) => {
      if (e.source !== "midi" || e.type !== "on" || isBlack(e.midi) || e.midi < 21 || e.midi > 108) return
      if (!listen.length) {
        setListen([e.midi])
        return
      }
      if (e.midi - listen[0] < 7) return
      setRange([listen[0], e.midi])
      setListen(null)
    })
  }, [listen])
  const select = (i: 0 | 1) => (
    <select
      className="max-w-24 rounded-lg border bg-background px-2 py-1.5 text-sm"
      aria-label={i ? "Última tecla branca" : "Primeira tecla branca"}
      value={range[i]}
      onChange={(e) => {
        setRange(i ? [low, +e.target.value] : [+e.target.value, high])
        setListen(null)
      }}
    >
      {white
        .filter((k) => (i ? k >= low + 7 : k <= high - 7))
        .map((k) => (
          <option key={k} value={k}>
            {name(k)}
          </option>
        ))}
    </select>
  )
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>Teclas visíveis</span>
        {select(0)} até {select(1)}
        {midi && (
          <Button size="sm" variant="outline" onClick={() => setListen(listen ? null : [])}>
            {listen ? "Cancelar seleção" : "Definir pelo MIDI"}
          </Button>
        )}
        <span className="ml-auto text-xs text-muted-foreground">
          {!ready
            ? "Iniciando rastreamento…"
            : camera.hands === 0
              ? "Sem mãos visíveis"
              : camera.hands === 1
                ? "Uma mão visível"
                : "Duas mãos visíveis"}
        </span>
      </div>
      <p className="rounded-lg bg-amber-400/15 px-3 py-2 text-sm font-medium" aria-live="polite">
        {listen
          ? listen.length
            ? "Agora toque a última tecla branca visível, pelo menos uma quinta acima de " + name(listen[0]) + "."
            : "Toque a primeira tecla branca visível, no lado grave."
          : corners.length < 4
            ? "Marque " + (corners.length + 1) + " de 4 · " + prompts[corners.length]
            : cal
              ? "A grade deve cobrir as teclas brancas e pretas. Confira antes de começar."
              : "Os cantos se cruzaram ou a área é muito pequena. Marque-os novamente."}
      </p>
      <div className="relative mx-auto w-fit max-w-full overflow-hidden rounded-xl bg-black">
        <Preview camera={camera} />
        <svg
          viewBox="0 0 1000 600"
          preserveAspectRatio="none"
          aria-label="Marcar cantos do teclado"
          className="absolute inset-0 size-full cursor-crosshair touch-manipulation"
          onClick={(e) => {
            if (corners.length === 4 || listen) return
            const rect = e.currentTarget.getBoundingClientRect()
            setCorners([
              ...corners,
              { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height },
            ])
          }}
        >
          {cal &&
            cal.keys.map((key) => (
              <polygon
                key={key.midi}
                points={pointList(keyOutline(cal, key))}
                fill={key.black ? "#22d3ee5c" : "#34d39926"}
                stroke={key.black ? "#a5f3fc" : "#6ee7b7"}
                strokeWidth={2}
              />
            ))}
          <polyline
            points={pointList(corners)}
            fill="none"
            stroke="#fbbf24"
            strokeWidth="3"
            strokeDasharray="8 5"
          />
          {corners.map(({ x, y }, i) => (
            <g key={i} transform={"translate(" + x * 1000 + "," + y * 600 + ")"}>
              <circle r="14" fill="#fbbf24" stroke="#111827" strokeWidth="2" />
              <text y="7" fontSize="20" fontWeight="700" textAnchor="middle" fill="#111827">
                {i + 1}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Enquadre as mãos e todas as teclas que vai tocar. Marque os quatro cantos externos do trecho escolhido. A
        frente é a borda mais próxima de você.
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          size="sm"
          variant="ghost"
          disabled={!corners.length}
          onClick={() => setCorners(corners.slice(0, -1))}
        >
          <Undo2Icon />
          Desfazer
        </Button>
        <Button size="sm" variant="ghost" disabled={!corners.length} onClick={() => setCorners([])}>
          Refazer
        </Button>
        <Button
          className="ml-auto"
          disabled={!cal || !ready || !!listen}
          onClick={() => {
            if (cal) camera.apply(cal)
          }}
        >
          <CheckIcon />
          Usar calibração
        </Button>
      </div>
    </>
  )
}

export function CameraSetup({ camera }: { camera: Camera }) {
  const modal = useRef<HTMLDialogElement>(null)
  const [retryDevice, setRetryDevice] = useState("")
  const midi = useHasMidi()
  useEffect(() => {
    const el = modal.current!
    el.showModal()
    return () => el.close()
  }, [])
  const { stream, devices, loading, error } = camera
  return (
    <dialog
      ref={modal}
      onCancel={camera.cancel}
      aria-labelledby="vision-title"
      className="m-auto max-h-[94svh] w-[min(95vw,46rem)] rounded-2xl border bg-background text-foreground shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      <div className="flex flex-col gap-3 p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 id="vision-title" className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <ScanLineIcon className="size-5 text-amber-500" /> {stream ? "Calibrar teclado" : "Câmera do professor"}
          </h2>
          <Button
            variant="ghost"
            size="icon"
            aria-label={camera.calibration ? "Fechar ajustes" : "Fechar câmera"}
            onClick={camera.cancel}
          >
            <XIcon />
          </Button>
        </div>
        {!midi && (
          <p className="rounded-lg bg-muted px-3 py-2 text-sm">
            Conecte o piano MIDI para identificar os dedos a cada nota. Você já pode ajustar o enquadramento.
          </p>
        )}
        {error && (
          <p className="text-sm text-rose-500" role="alert">
            {error}
          </p>
        )}
        {!stream ? (
          <>
            <p className="text-sm leading-relaxed">
              Posicione a câmera acima das teclas, com os pulsos e as pontas dos dedos visíveis. Use a câmera do
              computador, uma webcam USB ou um celular conectado como webcam.
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              A imagem é analisada neste navegador, sem gravação ou microfone. O professor compara os dedos com o
              dedilhado sugerido e indica padrões de movimento. Estimativas incertas ficam fora da avaliação.
            </p>
            {devices.length > 0 && (
              <select
                aria-label="Escolher câmera"
                disabled={loading}
                value={retryDevice}
                onChange={(e) => setRetryDevice(e.target.value)}
                className="w-full rounded-lg border bg-background px-2 py-2 text-sm"
              >
                <option value="">Câmera padrão</option>
                {devices.map((device, i) => (
                  <option key={device.deviceId} value={device.deviceId}>
                    {device.label || "Câmera " + (i + 1)}
                  </option>
                ))}
              </select>
            )}
            <Button size="lg" disabled={loading} onClick={() => camera.start(retryDevice)}>
              {loading ? (
                <>
                  <LoaderCircleIcon className="animate-spin" />
                  Aguardando permissão…
                </>
              ) : (
                <>
                  <CameraIcon />
                  Ligar câmera
                </>
              )}
            </Button>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <select
                aria-label="Escolher câmera"
                value={stream.getVideoTracks()[0]?.getSettings().deviceId ?? ""}
                className="min-w-0 flex-1 rounded-lg border bg-background px-2 py-2 text-sm"
                onChange={(e) => camera.start(e.target.value)}
              >
                {!devices.length && <option value="">Câmera atual</option>}
                {devices.map((d, i) => (
                  <option value={d.deviceId} key={d.deviceId}>
                    {d.label || "Câmera " + (i + 1)}
                  </option>
                ))}
              </select>
              <Button variant="outline" onClick={() => camera.stop()}>
                <PowerIcon />
                Desligar
              </Button>
            </div>
            <Corners camera={camera} />
          </>
        )}
      </div>
    </dialog>
  )
}
