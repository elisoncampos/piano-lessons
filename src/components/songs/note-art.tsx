import { memo, useMemo } from "react"

import { cn } from "@/lib/utils"
import type { MelodyNote } from "@/lib/music/melody"

const COLOR = { right: "#38bdf8", left: "#fb923c" } as const
/** more than this and the drawing thins out (it's a picture, not a score) */
const MAX_NOTES = 1400

/** A hue of its own for each song, for glows and accents. */
export function songHue(id: string) {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return h % 360
}

/**
 * A song's cover: its own notes as a piano roll, right hand in blue and left in orange.
 * `beats` limits it to the opening.
 */
export const NoteArt = memo(function NoteArt({
  notes,
  beats,
  className,
}: {
  notes: MelodyNote[]
  beats?: number
  className?: string
}) {
  const art = useMemo(() => {
    let shown = beats ? notes.filter((n) => n.at < beats) : notes
    if (shown.length > MAX_NOTES) {
      const step = shown.length / MAX_NOTES
      shown = Array.from({ length: MAX_NOTES }, (_, i) => shown[Math.floor(i * step)])
    }
    if (!shown.length) return null
    const lo = Math.min(...shown.map((n) => n.midi)) - 2
    const hi = Math.max(...shown.map((n) => n.midi)) + 2
    const length = beats ?? shown.reduce((e, n) => Math.max(e, n.at + n.dur), 0)
    return { shown, lo, hi, length: Math.max(length, 1) }
  }, [notes, beats])

  if (!art) return <div className={className} />
  const { shown, hi, lo, length } = art
  return (
    <svg
      viewBox={`0 0 ${length} ${hi - lo}`}
      preserveAspectRatio="none"
      aria-hidden
      className={cn("block", className)}
    >
      {shown.map((n, i) => (
        <rect
          key={i}
          x={n.at}
          y={hi - n.midi - 0.5}
          width={Math.max(0.15, n.dur - 0.12)}
          height={0.9}
          fill={COLOR[n.hand]}
          opacity={n.hand === "left" ? 0.75 : 0.95}
        />
      ))}
    </svg>
  )
})
