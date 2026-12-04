import { CheckIcon, RotateCcwIcon } from "lucide-react"
import { useMemo } from "react"

import { NoteChip } from "@/components/music/note-chip"
import { Button } from "@/components/ui/button"
import { useSequenceJudge } from "@/hooks/use-judges"
import { cn } from "@/lib/utils"
import { FINGER_NAMES, runFingering, scaleFingering, type Hand } from "@/lib/music/fingering"
import { formatNote, mod12 } from "@/lib/music/notes"
import { scaleRun, type BuiltScale, type ScaleDirection } from "@/lib/music/scales"
import { useKeyboardDisplay, type Marks } from "@/store/keyboard-view"
import { keyboardRange, useSettings } from "@/store/settings"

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
    () => customFingers ?? runFingering(scaleFingering(scale.rootPc, scale.type.id, hand, octaves), direction),
    [customFingers, scale, hand, octaves, direction]
  )
  const key = `${scale.rootPc}-${scale.type.id}-${direction}-${octaves}-${run.join(",")}-${resetKey}`

  const seq = useSequenceJudge({
    rootPc: scale.rootPc,
    run,
    enabled: true,
    resetKey: key,
    onComplete,
  })

  const nameOf = (offset: number) => {
    const n = byPc.get(mod12(scale.rootPc + offset))
    return n ? formatNote(n.spelled, notation) : "?"
  }

  const view = useMemo(() => {
    const marks: Marks = {}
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
      return { marks, judgePcs: [scale.rootPc], heldLabels: undefined }
    }
    if (seq.anchor == null) {
      const inRun = new Set(run.map((off) => mod12(scale.rootPc + off)))
      for (let m = range[0]; m <= range[1]; m++) {
        const n = byPc.get(mod12(m))
        if (!n || !inRun.has(n.pc)) continue
        const first = n.pc === mod12(scale.rootPc + run[0])
        marks[m] = { tone: first ? "next" : "scale", label: label(m), finger: first ? fingers?.[0] : undefined }
      }
      return { marks, judgePcs: [scale.rootPc], heldLabels: undefined }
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
      judgePcs: [],
      judgeMidis: [prev, seq.expectedMidi].filter((x): x is number => x != null),
    }
  }, [seq.anchor, seq.index, seq.done, seq.expectedMidi, run, byPc, notation, range, scale.rootPc, fingers, suggest])
  const fingerText = (i: number) =>
    fingers?.[i] != null ? ` com o ${FINGER_NAMES[fingers[i]]} (${fingers[i]})` : ""
  useKeyboardDisplay(view)

  const center = align === "center"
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
      <div className={cn("flex flex-wrap gap-2", center && "justify-center")}>
        {run.map((off, i) => (
          <NoteChip
            key={i}
            size="lg"
            name={nameOf(off)}
            sub={fingers?.[i] != null ? `dedo ${fingers[i]}` : undefined}
            className="min-w-14 px-2 py-2"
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
      <div className="flex items-center gap-3 text-base text-muted-foreground">
        {seq.errors > 0 && (
          <span className="text-rose-600 tabular-nums dark:text-rose-400">
            {seq.errors} erro{seq.errors === 1 ? "" : "s"}
          </span>
        )}
        <Button variant="ghost" onClick={seq.restart}>
          <RotateCcwIcon data-icon="inline-start" /> Recomeçar
        </Button>
      </div>
    </div>
  )
}
