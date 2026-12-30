import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"

import { cn } from "@/lib/utils"
import {
  formatNote,
  isBlack,
  midiLabel,
  mod12,
  neutralSpelling,
  type Notation,
} from "@/lib/music/notes"
import type { TutorNote } from "@/lib/music/tutor"
import { HandTutor } from "./tutor/hand-tutor"
import { BLACK_HEIGHT } from "./tutor/pose"
import { noteOff, noteOn } from "@/store/input"
import type { KeyLabels } from "@/store/settings"
import type { KeyMark, MarkTone, Marks } from "@/store/keyboard-view"

export interface PianoProps {
  start: number
  end: number
  marks?: Marks
  tutor?: TutorNote[]
  held?: number[]
  judgePcs?: number[] | null
  judgeMidis?: number[] | null
  heldLabels?: Record<number, string>
  labels?: KeyLabels
  notation?: Notation
  interactive?: boolean
  height?: number
  /** minimum white key width before the piano scrolls horizontally */
  minKeyWidth?: number
  className?: string
}

type HeldState = "neutral" | "correct" | "wrong"

const WHITE_MARK: Record<MarkTone, string> = {
  finger: "bg-white bg-linear-to-b from-zinc-100 to-white text-zinc-500",
  scale: "bg-sky-100 text-sky-900",
  root: "bg-amber-200 text-amber-950",
  target: "bg-sky-300 text-sky-950",
  next: "bg-violet-300 text-violet-950 animate-pulse",
  done: "bg-emerald-100 text-emerald-900",
}
const WHITE_HELD: Record<HeldState, string> = {
  neutral: "bg-blue-400 text-white",
  correct: "bg-emerald-400 text-emerald-950",
  wrong: "bg-rose-400 text-white",
}
const BLACK_MARK: Record<MarkTone, string> = {
  finger: "from-zinc-700 to-zinc-950 text-zinc-300",
  scale: "from-sky-700 to-sky-900 text-sky-50",
  root: "from-amber-500 to-amber-700 text-amber-50",
  target: "from-sky-500 to-sky-700 text-white",
  next: "from-violet-500 to-violet-700 text-white animate-pulse",
  done: "from-emerald-700 to-emerald-900 text-emerald-50",
}
const BLACK_HELD: Record<HeldState, string> = {
  neutral: "from-blue-500 to-blue-600 text-white",
  correct: "from-emerald-500 to-emerald-600 text-white",
  wrong: "from-rose-500 to-rose-600 text-white",
}
// nudges black keys like on a real piano (fraction of a white key)
const BLACK_OFFSET: Record<number, number> = { 1: -0.1, 3: 0.1, 6: -0.13, 8: 0, 10: 0.13 }

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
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

function KeyText({ label, finger, dark }: { label: string | null; finger?: number; dark?: boolean }) {
  if (!label && !finger) return null
  return (
    <span className="pointer-events-none flex flex-col items-center gap-1 leading-none whitespace-nowrap">
      {finger != null && (
        <span
          className={cn(
            "key-finger flex size-[1.6em] items-center justify-center rounded-full text-[0.95em] font-semibold",
            dark ? "bg-white text-zinc-900" : "bg-zinc-900 text-white"
          )}
          aria-label={`dedo ${finger}`}
        >
          {finger}
        </span>
      )}
      {label && <span>{label}</span>}
    </span>
  )
}

export function Piano({
  start,
  end,
  marks = {},
  tutor,
  held = [],
  judgePcs = null,
  judgeMidis = null,
  heldLabels,
  labels = "c",
  notation = "letter",
  interactive = true,
  height: requestedHeight = 160,
  minKeyWidth = 14,
  className,
}: PianoProps) {
  const [outerRef, outerWidth] = useWidth<HTMLDivElement>()

  const { whites, blacks, centers } = useMemo(() => {
    const whites: number[] = []
    const blacks: number[] = []
    for (let m = start; m <= end; m++) (isBlack(m) ? blacks : whites).push(m)
    const centers = new Map(whites.map((m, i) => [m, i + 0.5]))
    for (const b of blacks) {
      const prev = centers.get(b - 1)
      if (prev != null) centers.set(b, prev + 0.5 + (BLACK_OFFSET[mod12(b)] ?? 0))
    }
    return { whites, blacks, centers }
  }, [start, end])

  const n = whites.length
  const innerWidth = Math.max(outerWidth, n * minKeyWidth)
  const keyW = innerWidth / Math.max(n, 1)
  const height = tutor ? Math.min(requestedHeight, Math.max(78, Math.round(keyW * 3.65))) : requestedHeight
  const fontSize = Math.max(8, Math.min(12, keyW * 0.36))
  const showText = keyW >= 13

  const guided = new Set(tutor?.filter((n) => n.state !== "rest").map((n) => n.midi))
  // Follow the current notes on a scrollable phone keyboard, leaving manual
  // scrolling alone until the next target actually goes out of view.
  const focus = [...guided, ...Object.keys(marks).map(Number).filter(m => marks[m].tone === "finger")]
  const targets = focus.flatMap((m) => centers.has(m) ? [centers.get(m)! * keyW] : [])
  const first = Math.min(...targets)
  const last = Math.max(...targets)
  // A thumb can be on screen while the rest of the hand is outside the viewport.
  const margin = keyW * (guided.size ? 5 : 1)
  useLayoutEffect(() => {
    const el = outerRef.current
    if (!el || !outerWidth || innerWidth <= outerWidth || first > last) return
    if (first - margin < el.scrollLeft || last + margin > el.scrollLeft + outerWidth) {
      el.scrollLeft = (first + last - outerWidth) / 2
    }
  }, [outerRef, outerWidth, innerWidth, first, last, margin])

  const heldSet = useMemo(() => new Set(held), [held])
  const judging = judgePcs != null || judgeMidis != null
  const judgeSet = useMemo(() => new Set((judgePcs ?? []).map(mod12)), [judgePcs])
  const judgeMidiSet = useMemo(() => new Set(judgeMidis ?? []), [judgeMidis])

  const heldState = (m: number): HeldState | null => {
    if (!heldSet.has(m)) return null
    if (!judging) return "neutral"
    return judgeSet.has(mod12(m)) || judgeMidiSet.has(m) ? "correct" : "wrong"
  }

  const labelFor = (m: number, mark: KeyMark | undefined, hs: HeldState | null) => {
    if (mark?.label) return mark.label
    if (hs) return heldLabels?.[mod12(m)] ?? formatNote(neutralSpelling(m), notation)
    if (labels === "all") return formatNote(neutralSpelling(m), notation)
    if (labels === "c" && mod12(m) === 0) return midiLabel(m, notation)
    return null
  }

  // ---------- pointer handling (mouse + multi-touch, with glissando) ----------
  const pointers = useRef(new Map<number, number>())
  useEffect(() => {
    if (!interactive) return
    const map = pointers.current
    const up = (e: PointerEvent) => {
      const m = map.get(e.pointerId)
      if (m !== undefined) {
        noteOff(m, "mouse")
        map.delete(e.pointerId)
      }
    }
    window.addEventListener("pointerup", up)
    window.addEventListener("pointercancel", up)
    return () => {
      window.removeEventListener("pointerup", up)
      window.removeEventListener("pointercancel", up)
      for (const m of map.values()) noteOff(m, "mouse")
      map.clear()
    }
  }, [interactive])

  const midiFromEvent = (e: React.PointerEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-midi]")
    return el ? Number(el.dataset.midi) : null
  }

  const onPointerDown = (e: React.PointerEvent) => {
    if (!interactive || e.button > 0) return
    const m = midiFromEvent(e)
    if (m == null) return
    e.preventDefault()
    const t = e.target as HTMLElement
    if (t.hasPointerCapture?.(e.pointerId)) t.releasePointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, m)
    noteOn(m, 0.7, "mouse")
  }

  const onPointerOver = (e: React.PointerEvent) => {
    if (!interactive) return
    const cur = pointers.current.get(e.pointerId)
    if (cur === undefined) return
    const m = midiFromEvent(e)
    if (m == null || m === cur) return
    noteOff(cur, "mouse")
    pointers.current.set(e.pointerId, m)
    noteOn(m, 0.7, "mouse")
  }

  return (
    <div
      ref={outerRef}
      className={cn("w-full overflow-x-auto overflow-y-hidden", className)}
    >
      <div className="piano-bed relative" data-narrow={keyW < 34 || undefined} style={{ width: innerWidth || "100%" }}>
        <div
          className={cn(
            "relative select-none touch-none rounded-b-md",
            interactive && "cursor-pointer"
          )}
          style={{ height, fontSize }}
          onPointerDown={onPointerDown}
          onPointerOver={onPointerOver}
          onContextMenu={(e) => e.preventDefault()}
        >
          {whites.map((m, i) => {
            const mark = marks[m]
            const hs = heldState(m)
            const label = showText ? labelFor(m, mark, hs) : null
            return (
              <div
                key={m}
                data-midi={m}
                data-guided={guided.has(m) || undefined}
                data-hand={guided.has(m) ? tutor?.find((note) => note.midi === m)?.hand : undefined}
                aria-label={midiLabel(m, notation)}
                className={cn(
                  "absolute top-0 bottom-0 flex items-end justify-center rounded-b-[5px] border-r border-zinc-300 pb-1.5 font-medium text-zinc-500 transition-[background-color,transform,box-shadow] duration-75 first:border-l",
                  hs
                    ? cn(WHITE_HELD[hs], "translate-y-px shadow-[inset_0_-2px_0_rgba(0,0,0,0.12)]")
                    : mark
                      ? cn(WHITE_MARK[mark.tone], "shadow-[inset_0_-5px_0_rgba(0,0,0,0.08)]")
                      : "bg-white bg-linear-to-b from-zinc-100 to-white shadow-[inset_0_-5px_0_rgba(0,0,0,0.07)]"
                )}
                style={{ left: i * keyW, width: keyW }}
              >
                <KeyText label={label} finger={showText ? mark?.finger : undefined} />
              </div>
            )
          })}
          {blacks.map((m) => {
            const center = centers.get(m)
            if (center === undefined) return null
            const bw = keyW * 0.6
            const left = center * keyW - bw / 2
            const mark = marks[m]
            const hs = heldState(m)
            const label = showText ? labelFor(m, mark, hs) : null
            return (
              <div
                key={m}
                data-black
                data-midi={m}
                data-guided={guided.has(m) || undefined}
                data-hand={guided.has(m) ? tutor?.find((note) => note.midi === m)?.hand : undefined}
                aria-label={midiLabel(m, notation)}
                className={cn(
                  "absolute top-0 z-10 flex items-end justify-center rounded-b-[4px] border border-zinc-950 bg-linear-to-b pb-1 text-[0.8em] font-medium transition-[transform] duration-75",
                  hs
                    ? cn(BLACK_HELD[hs], "translate-y-px")
                    : mark
                      ? BLACK_MARK[mark.tone]
                      : "from-zinc-700 to-zinc-950 text-zinc-300 shadow-[inset_0_-4px_0_rgba(255,255,255,0.08)]"
                )}
                style={{ left, width: bw, height: `calc(${BLACK_HEIGHT * height}px + var(--key-depth, 0px))` }}
              >
                <KeyText label={label} finger={showText ? mark?.finger : undefined} dark />
              </div>
            )
          })}
        </div>
        {tutor && (
          <HandTutor
            frame={{ notes: tutor, held, centers, keyW, height }}
            notation={notation}
            spelling={heldLabels}
          />
        )}
      </div>
    </div>
  )
}
