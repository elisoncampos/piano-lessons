import { useLayoutEffect, useMemo, useRef, useState } from "react"

import { ScoreRoll } from "@/components/music/score-roll"
import { cn } from "@/lib/utils"
import type { Hands, MelodyNote } from "@/lib/music/melody"
import { formatNote, neutralSpelling, type Notation } from "@/lib/music/notes"

interface MelodyRollProps {
  notes: MelodyNote[]
  /** hands the learner is playing; the other hand is drawn in grey */
  hands: Hands
  meter: number
  /** onset of the step being asked now (null when finished) */
  currentAt: number | null
  /** while listening: where the playhead is */
  playBeat?: number | null
  notation: Notation
  onSeek?: (beat: number) => void
  /** number shown on the first bar, minus one (a stretch cut out of a longer song) */
  firstBar?: number
  offset?: number
  height?: number
  /** cap for wide pieces (they grow taller to keep chords readable) */
  maxHeight?: number
  className?: string
}

const NOTE_H = 20
/** vertical space per semitone: a whole step stays readable inside a chord */
const MIN_ROW = 8
const MAX_H = 280

function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    ro.observe(el)
    setWidth(el.getBoundingClientRect().width)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

/**
 * The melody as bars on a timeline: longer bar = hold longer, higher = higher note.
 * The current notes sit near the left edge and the rest scrolls in from the right.
 */
export function MelodyRoll(props: MelodyRollProps) {
  if (props.onSeek) return <LegacyRoll {...props} />
  return (
    <ScoreRoll
      notes={props.notes}
      hands={props.hands}
      meter={props.meter}
      beat={props.playBeat ?? props.currentAt ?? props.notes.at(-1)?.at ?? 0}
      firstBar={props.firstBar}
      shift={props.offset}
      roll
      className={cn("h-48 sm:h-52", props.className)}
    />
  )
}

function LegacyRoll({
  notes,
  hands,
  meter,
  currentAt,
  playBeat = null,
  notation,
  onSeek,
  firstBar = 0,
  height: minHeight = 160,
  maxHeight = MAX_H,
  className,
}: MelodyRollProps) {
  const [ref, width] = useWidth()
  const ppb = width < 520 ? 44 : 64
  const anchor = Math.max(40, width * 0.2)

  const { lo, rowH, length, height } = useMemo(() => {
    const midis = notes.map((n) => n.midi)
    const lo = Math.min(...midis)
    const hi = Math.max(...midis)
    const span = Math.max(8, hi - lo)
    const length = notes.reduce((end, n) => Math.max(end, n.at + n.dur), 0)
    const height = Math.max(minHeight, Math.min(maxHeight, span * MIN_ROW + NOTE_H + 24))
    return { lo, rowH: (height - 24 - NOTE_H) / span, length, height }
  }, [notes, minHeight, maxHeight])

  const focus = playBeat ?? currentAt ?? length
  const shift = anchor - focus * ppb
  const bars = Math.ceil(length / meter)
  const top = (midi: number) => height - 8 - NOTE_H - (midi - lo) * rowH

  return (
    <div
      ref={ref}
      className={cn("relative w-full overflow-hidden rounded-2xl bg-muted/50", className)}
      style={{ height }}
    >
      <div
        className={cn("absolute inset-y-0 left-0", playBeat == null && "transition-transform duration-300 ease-out")}
        style={{ transform: `translateX(${shift}px)` }}
      >
        {Array.from({ length: bars + 1 }, (_, b) => (
          <div
            key={b}
            className="absolute inset-y-0 border-l border-foreground/10"
            style={{ left: b * meter * ppb }}
            aria-hidden
          >
            {b < bars && <span className="absolute top-1 left-1.5 text-xs text-muted-foreground/70 tabular-nums">{firstBar + b + 1}</span>}
          </div>
        ))}
        {notes.map((n, i) => {
          const mine = hands === "both" || n.hand === hands
          const isNow = mine && currentAt != null && Math.abs(n.at - currentAt) < 1e-6
          const done = mine && (currentAt == null || n.at < currentAt - 1e-6)
          const sounding = playBeat != null && playBeat >= n.at && playBeat < n.at + n.dur
          const w = Math.max(14, n.dur * ppb - 3)
          const name = formatNote(neutralSpelling(n.midi), notation)
          return (
            <button
              key={i}
              type="button"
              tabIndex={-1}
              onClick={() => onSeek?.(n.at)}
              aria-label={`${name}, compasso ${firstBar + Math.floor(n.at / meter) + 1}`}
              className={cn(
                "absolute flex items-center gap-1 overflow-hidden rounded-[5px] px-1.5 text-left text-xs leading-none font-semibold whitespace-nowrap transition-colors",
                onSeek ? "cursor-pointer" : "cursor-default",
                sounding
                  ? "bg-amber-400 text-amber-950"
                  : isNow
                    ? "bg-violet-500 text-white ring-2 ring-violet-300 dark:ring-violet-700"
                    : !mine
                      ? "bg-foreground/10 text-muted-foreground"
                      : done
                        ? "bg-emerald-500/20 text-emerald-800 dark:text-emerald-200"
                        : n.hand === "left"
                          ? "bg-orange-300 text-orange-950"
                          : "bg-sky-300 text-sky-950"
              )}
              style={{ left: n.at * ppb + 1, top: top(n.midi), width: w, height: NOTE_H }}
            >
              {w >= 18 && <span>{name}</span>}
              {n.finger != null && w >= 34 && mine && (
                <span className="ml-auto flex size-3.5 items-center justify-center rounded-full bg-black/15 text-[10px] leading-none">
                  {n.finger}
                </span>
              )}
            </button>
          )
        })}
        {playBeat != null && (
          <div className="absolute inset-y-0 w-0.5 bg-amber-500" style={{ left: playBeat * ppb }} aria-hidden />
        )}
      </div>
      <div className="pointer-events-none absolute inset-y-0 w-px bg-violet-500/40" style={{ left: anchor }} aria-hidden />
    </div>
  )
}
