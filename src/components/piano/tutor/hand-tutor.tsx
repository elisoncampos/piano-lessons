import { useEffect, useLayoutEffect, useRef, useState } from "react"

import { FINGER_NAMES, HAND_NAMES } from "@/lib/music/fingering"
import { isBlack, midiLabel, mod12, octaveOf, type Notation } from "@/lib/music/notes"
import { cn } from "@/lib/utils"
import { BLACK_HEIGHT, contactY } from "./pose"
import type { Frame } from "./motion"
import type { createRenderer } from "./renderer"

interface HandTutorProps {
  frame: Frame
  notation: Notation
  spelling?: Record<number, string>
}

export function HandTutor({ frame, notation, spelling }: HandTutorProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const renderer = useRef<Awaited<ReturnType<typeof createRenderer>>>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const el = canvas.current!
    let disposed = false
    const lost = () => setReady(false)
    el.addEventListener("webglcontextlost", lost)
    // Keep Three out of the initial bundle and leave the ordinary key labels in place without WebGL.
    import("./renderer")
      .then(async ({ createRenderer }) => {
        if (disposed) return
        const model = await createRenderer(el)
        if (disposed) return model?.dispose()
        renderer.current = model
        setReady(!!renderer.current)
      })
      .catch(lost)
    return () => {
      disposed = true
      el.removeEventListener("webglcontextlost", lost)
      renderer.current?.dispose()
      renderer.current = null
    }
  }, [])
  useLayoutEffect(() => {
    if (ready) renderer.current?.update(frame)
  }, [ready, frame])

  const { keyW, height, notes, held, centers } = frame
  const size = Math.min(24, height * 0.17, Math.max(12, keyW * 0.47))
  return (
    <div
      className="pointer-events-none"
      data-tutor={ready ? "ready" : "off"}
      style={{ height: ready ? `min(15svh, ${Math.min(154, keyW * 4.4)}px)` : 0 }}
    >
      <canvas
        ref={canvas}
        aria-hidden
        className="absolute inset-0 z-20 size-full [mask-image:linear-gradient(black_79%,transparent)] drop-shadow-[0_6px_6px_rgba(0,0,0,0.32)]"
      />
      {ready &&
        notes.map(({ hand, midi, finger, state }) => {
          const key = centers.get(midi)
          if (key == null || state === "rest") return null
          const down = held.includes(midi) || state === "down"
          // Let the numbers follow the arc of the fingers without hiding a key name.
          const top = isBlack(midi)
            ? height * BLACK_HEIGHT - size * 0.63
            : Math.max(
                height * BLACK_HEIGHT + size * 1.67,
                Math.min(height - size * 0.86, contactY(height, keyW, false, finger))
              )
          const name = spelling?.[mod12(midi)]
          const label = name ? name + octaveOf(midi) : midiLabel(midi, notation)
          return (
            <span
              key={hand + midi}
              data-finger={finger}
              data-hand={hand}
              data-contact={midi}
              aria-label={`${HAND_NAMES[hand]}, ${FINGER_NAMES[finger]} (${finger}), ${label}`}
              className={cn(
                "absolute z-30 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full font-bold text-zinc-950 shadow-md ring-2 ring-white transition-colors",
                down ? "bg-emerald-400" : hand === "right" ? "bg-sky-400" : "bg-orange-400"
              )}
              style={{
                width: size,
                height: size,
                fontSize: Math.round(size * 0.62),
                left: key * keyW,
                top,
              }}
            >
              {finger}
            </span>
          )
        })}
    </div>
  )
}
