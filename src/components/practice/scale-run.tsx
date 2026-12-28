import { CheckIcon } from "lucide-react"
import { useMemo } from "react"

import { RestartButton } from "@/components/game/hotkeys"
import { NoteChip } from "@/components/music/note-chip"
import { useSequenceJudge } from "@/hooks/use-judges"
import { cn } from "@/lib/utils"
import { FINGER_NAMES, handStart, isCrossing, runFingering, type Hand } from "@/lib/music/fingering"
import { formatNote, mod12 } from "@/lib/music/notes"
import { scaleRun, type BuiltScale, type ScaleDirection } from "@/lib/music/scales"
import { scaleTutor, suggestedFingers } from "@/lib/music/tutor"
import { useKeyboardDisplay, type Marks } from "@/store/keyboard-view"
import { keyboardRange, useSettings } from "@/store/settings"
import { completed } from "@/store/journal"
import { recordGuided } from "@/store/teacher"
import { Evenness, type Gap } from "./evenness"

interface ScaleRunProps {
  scale: BuiltScale
  direction: ScaleDirection
  octaves?: number
  /** which hand the finger numbers are for */
  hand?: Hand
  /** custom run (semitone offsets from the root) instead of the full scale */
  run?: number[]
  /** custom fingers for the custom run */
  fingers?: number[]
  /** change to restart */
  resetKey?: string
  align?: "start" | "center"
  /** MIDI note where we suggest starting; lights up one hand position instead of every octave */
  suggest?: number
  /** at the end, show how even the notes were (and where it stumbled) */
  timing?: boolean
  onComplete?: (errors: number) => void
  className?: string
}

const DIRECTION_TEXT: Record<ScaleDirection, string> = {
  up: "subindo",
  down: "descendo",
  updown: "subindo e depois descendo",
}

/** Play a scale note by note; the keyboard shows the next note. */
export function ScaleRun({
  scale,
  direction,
  octaves = 1,
  hand = "right",
  run: customRun,
  fingers: customFingers,
  resetKey = "",
  align = "start",
  suggest,
  timing = false,
  onComplete,
  className,
}: ScaleRunProps) {
  const { notation, keyboardSize } = useSettings()
  const range = keyboardRange(keyboardSize)
  const run = useMemo(
    () => customRun ?? scaleRun(scale.type, direction, octaves),
    [customRun, scale.type, direction, octaves]
  )
  const byPc = useMemo(() => new Map(scale.notes.map((n) => [n.pc, n])), [scale])
  const fingers = useMemo(
    () => customFingers ?? runFingering(suggestedFingers(scale, hand, octaves), direction)!,
    [customFingers, scale, hand, octaves, direction]
  )
  const key = `${hand}-${scale.rootPc}-${scale.type.id}-${direction}-${octaves}-${run.join(",")}-${resetKey}`

  const seq = useSequenceJudge({
    rootPc: scale.rootPc,
    run,
    enabled: true,
    resetKey: key,
    onComplete: (errors, trace, firstMidi) => {
      if (!customRun && octaves === 1) {
        recordGuided({ kind: "scale", root: scale.rootPc, type: scale.type.id, hands: hand },
          "Escalas · " + DIRECTION_TEXT[direction], trace, { descending: direction === "down", firstMidi })
      } else {
        completed({
          kind: "scale",
          title: "Escalas · " + DIRECTION_TEXT[direction],
          assisted: true,
          accuracy: Math.round((100 * run.length) / (run.length + errors)),
        })
      }
      onComplete?.(errors)
    },
  })

  const nameOf = (offset: number) => {
    const n = byPc.get(mod12(scale.rootPc + offset))
    return n ? formatNote(n.spelled, notation) : "?"
  }

  const view = useMemo(() => {
    const marks: Marks = {}
    const start = seq.anchor ?? suggest ?? handStart(scale.rootPc, hand)
    const tutor = scaleTutor(hand, start, run, fingers, seq.index)
    const label = (m: number) => {
      const n = byPc.get(mod12(m))
      return n ? formatNote(n.spelled, notation) : undefined
    }
    if (seq.anchor == null && suggest != null) {
      run.forEach((off, i) => {
        const m = suggest + off
        if (marks[m]) return
        marks[m] = { tone: i === 0 ? "next" : "scale", label: label(m), finger: fingers?.[i] }
      })
      return { marks, tutor, judgePcs: [mod12(scale.rootPc + run[0])], heldLabels: undefined }
    }
    if (seq.anchor == null) {
      const inRun = new Set(run.map((off) => mod12(scale.rootPc + off)))
      for (let m = range[0]; m <= range[1]; m++) {
        const n = byPc.get(mod12(m))
        if (!n || !inRun.has(n.pc)) continue
        const first = n.pc === mod12(scale.rootPc + run[0])
        marks[m] = { tone: first ? "next" : "scale", label: label(m), finger: first ? fingers?.[0] : undefined }
      }
      return { marks, tutor, judgePcs: [mod12(scale.rootPc + run[0])], heldLabels: undefined }
    }
    // a note can appear twice (up and down): next > played > still to play
    const rank = { scale: 0, done: 1, next: 2 } as const
    run.forEach((off, i) => {
      const m = seq.anchor! + off
      const tone = seq.done || i < seq.index ? "done" : i === seq.index ? "next" : "scale"
      const prev = marks[m]?.tone as keyof typeof rank | undefined
      if (!prev || rank[tone] > rank[prev])
        marks[m] = { tone, label: label(m), finger: tone === "next" ? fingers?.[i] : undefined }
    })
    const prev = seq.index > 0 ? seq.anchor + run[seq.index - 1] : null
    return {
      marks,
      tutor,
      judgePcs: [],
      judgeMidis: [prev, seq.expectedMidi].filter((x): x is number => x != null),
    }
  }, [seq.anchor, seq.index, seq.done, seq.expectedMidi, run, byPc, notation, range, scale.rootPc, fingers, suggest, hand])
  const fingerText = (i: number) =>
    fingers?.[i] != null ? ` com o ${FINGER_NAMES[fingers[i]]} (${fingers[i]})` : ""
  useKeyboardDisplay(view)

  const gaps = useMemo<Gap[]>(
    () =>
      seq.times.slice(1).map((t, i) => ({
        ms: t - seq.times[i],
        label: `${nameOf(run[i])} → ${nameOf(run[i + 1])}`,
        crossing: isCrossing(run[i], run[i + 1], fingers?.[i], fingers?.[i + 1], hand),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [seq.times, run, fingers, hand, notation]
  )

  const center = align === "center"
  // long runs (two octaves) get smaller chips so they don't take the whole screen
  const long = run.length > 16
  return (
    <div className={cn("flex flex-col gap-5", center && "items-center text-center", className)}>
      <p className="text-xl">
        {seq.done ? (
          <span className="inline-flex items-center gap-2 font-medium text-emerald-600 dark:text-emerald-400">
            <CheckIcon className="size-6" />
            {seq.errors === 0 ? "Perfeito, sem nenhum erro!" : `Completa, com ${seq.errors} erro${seq.errors > 1 ? "s" : ""}.`}
          </span>
        ) : seq.anchor == null ? (
          <>
            Comece {suggest != null ? "no" : "em qualquer"} <b className="font-semibold">{nameOf(run[0])}</b>
            {suggest != null ? " aceso" : ""}
            {fingerText(0)} e vá {DIRECTION_TEXT[direction]}.
          </>
        ) : (
          <>
            Agora: <b className="font-semibold">{nameOf(run[seq.index])}</b>
            {fingerText(seq.index)}
          </>
        )}
      </p>
      {timing && seq.done ? (
        <Evenness gaps={gaps} />
      ) : (
        <>
          {long && (
            // on a phone, 29 chips would fill the screen: a bar is enough, the keyboard shows the next key
            <div className="flex w-full max-w-xs flex-col gap-1.5 sm:hidden">
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-violet-500 transition-[width] duration-300"
                  style={{ width: `${((seq.done ? run.length : seq.index) / run.length) * 100}%` }}
                />
              </div>
              <span className="text-sm text-muted-foreground tabular-nums">
                {seq.done ? run.length : seq.index} de {run.length} notas
              </span>
            </div>
          )}
      <div
        className={cn(
          "flex flex-wrap",
          long ? "gap-1.5 max-sm:hidden" : "gap-2 max-sm:gap-1.5",
          center && "justify-center"
        )}
      >
        {run.map((off, i) => (
          <NoteChip
            key={i}
            size={long ? "md" : "lg"}
            name={nameOf(off)}
            sub={
              fingers?.[i] == null ? undefined : long ? (
                fingers[i]
              ) : (
                <>
                  <span className="max-sm:hidden">dedo </span>
                  {fingers[i]}
                </>
              )
            }
            className={
              long
                ? "min-w-10 px-1.5 py-1"
                : "min-w-14 px-2 py-2 max-sm:min-w-10 max-sm:px-1.5 max-sm:py-1 max-sm:[&>span:first-child]:text-lg"
            }
            tone={
              seq.done || i < seq.index
                ? "done"
                : i === seq.index && seq.anchor != null
                  ? "next"
                  : i === 0
                    ? "next"
                    : "muted"
            }
          />
        ))}
      </div>
        </>
      )}
      <div className="flex items-center gap-3 text-base text-muted-foreground">
        {seq.errors > 0 && (
          <span className="text-rose-600 tabular-nums dark:text-rose-400">
            {seq.errors} erro{seq.errors === 1 ? "" : "s"}
          </span>
        )}
        <RestartButton variant="ghost" size="lg" disabled={seq.anchor == null && seq.errors === 0} onRestart={seq.restart} />
      </div>
    </div>
  )
}
