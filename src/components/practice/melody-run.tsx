import { CheckIcon, RotateCcwIcon, SquareIcon, Volume2Icon } from "lucide-react"
import { useMemo } from "react"

import { MelodyRoll } from "@/components/practice/melody-roll"
import { Button } from "@/components/ui/button"
import { useMelodyJudge } from "@/hooks/use-melody-judge"
import { usePiecePlayer } from "@/hooks/use-piece-player"
import { cn } from "@/lib/utils"
import { synth } from "@/lib/audio/synth"
import { FINGER_NAMES } from "@/lib/music/fingering"
import { melodySteps, type Hands, type MelodyNote, type Piece } from "@/lib/music/melody"
import { formatNote, joinList, neutralSpelling, type Notation } from "@/lib/music"
import { useKeyboardDisplay, type Marks } from "@/store/keyboard-view"
import { useSettings } from "@/store/settings"

interface MelodyRunProps {
  piece: Piece
  /** notes to use (defaults to piece.notes; the song page passes them fitted to the keyboard) */
  notes?: MelodyNote[]
  hands: Hands
  /** tempo for "Ouvir": 1 = as written */
  speed?: number
  /** "lesson" keeps it to the essentials */
  variant?: "lesson" | "full"
  onComplete?: (errors: number) => void
  className?: string
}

const name = (m: number, notation: Notation) => formatNote(neutralSpelling(m), notation)

function stepText(notes: MelodyNote[], notation: Notation, hands: Hands) {
  if (notes.length === 1) {
    const n = notes[0]
    const finger = n.finger ? ` com o ${FINGER_NAMES[n.finger]} (${n.finger})` : ""
    const hand = hands === "both" ? (n.hand === "left" ? ", mão esquerda" : ", mão direita") : ""
    return `${name(n.midi, notation)}${finger}${hand}`
  }
  const left = notes.filter((n) => n.hand === "left")
  const right = notes.filter((n) => n.hand === "right")
  const names = (ns: MelodyNote[]) => joinList(ns.map((n) => name(n.midi, notation)))
  if (left.length && right.length) return `${names(left)} na esquerda, ${names(right)} na direita`
  return `${names(notes)}, juntos`
}

/**
 * Plays a melody in "wait mode": the keyboard lights the next note and waits
 * for it. Rhythm comes from listening ("Ouvir") and from the length of each bar.
 */
export function MelodyRun({ piece, notes: notesIn, hands, speed = 1, variant = "lesson", onComplete, className }: MelodyRunProps) {
  const notation = useSettings((s) => s.notation)
  const notes = notesIn ?? piece.notes
  const steps = useMemo(() => melodySteps(notes, hands), [notes, hands])
  const others = useMemo(() => (hands === "both" ? [] : notes.filter((n) => n.hand !== hands)), [notes, hands])
  const player = usePiecePlayer()

  const judge = useMelodyJudge(steps, {
    onComplete,
    // practicing one hand: the other hand plays along until the next step
    onStep: (i, off) => {
      if (!others.length) return
      const from = steps[i].at
      const to = steps[i + 1]?.at ?? Infinity
      const spb = 60 / piece.bpm
      const along = others.filter((n) => n.at >= from - 1e-6 && n.at < to - 1e-6)
      if (along.length)
        synth.schedule(along.map((n) => ({ at: (n.at - from) * spb, dur: n.dur * spb, midi: n.midi + off, velocity: 0.42 })))
    },
  })

  const offset = judge.offset ?? 0
  const step = judge.step
  const view = useMemo(() => {
    const marks: Marks = {}
    if (player.beat != null) {
      for (const n of notes)
        if (player.beat >= n.at && player.beat < n.at + n.dur)
          marks[n.midi + offset] = { tone: "next", label: name(n.midi, notation), finger: n.finger }
      return { marks, judgePcs: null }
    }
    if (!step) return { marks, judgePcs: null }
    steps[judge.index + 1]?.notes.forEach((n) => (marks[n.midi + offset] = { tone: "scale" }))
    step.notes.forEach(
      (n) =>
        (marks[n.midi + offset] = {
          tone: judge.got.includes(n.midi) ? "done" : "next",
          label: name(n.midi, notation),
          finger: n.finger,
        })
    )
    const prev = steps[judge.index - 1]?.notes ?? []
    return { marks, judgePcs: [], judgeMidis: [...step.notes, ...prev].map((n) => n.midi + offset) }
  }, [player.beat, notes, offset, notation, step, steps, judge.index, judge.got])
  useKeyboardDisplay(view)

  const listen = () => {
    if (player.playing) return player.stop()
    // from the current note to the end; from the start when finished or not started
    const from = judge.done || judge.index === 0 ? 0 : (step?.at ?? 0)
    player.play(notes, { bpm: piece.bpm, from: from - (from % piece.meter), speed, offset })
  }
  const seek = (beat: number) => {
    player.stop()
    const i = steps.findIndex((s) => s.at >= beat - 1e-6)
    judge.seek(i < 0 ? steps.length - 1 : i)
  }

  const bar = step ? Math.floor(step.at / piece.meter) + 1 : null
  const bars = Math.ceil(steps.length ? (steps[steps.length - 1].at + 0.001) / piece.meter : 1)
  const first = judge.index === 0 && judge.offset == null

  return (
    <div className={cn("flex w-full flex-col items-center gap-5", className)}>
      <p role="status" className="flex min-h-9 items-center gap-2 text-center text-2xl font-medium text-balance">
        {judge.done ? (
          <span className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
            <CheckIcon className="size-7" />
            {judge.errors === 0
              ? "Você tocou tudo, sem errar nenhuma nota!"
              : `Você tocou tudo! ${judge.errors} ${judge.errors === 1 ? "nota errada" : "notas erradas"} no caminho.`}
          </span>
        ) : judge.wrong != null && step ? (
          <span className="text-rose-600 dark:text-rose-400">
            Esse foi o {name(judge.wrong, notation)}.{" "}
            {step.notes.length === 1 ? `Procure o ${name(step.notes[0].midi, notation)} aceso.` : "Procure as teclas acesas."}
          </span>
        ) : step ? (
          <span>
            {first ? "Comece: " : "Agora: "}
            {stepText(step.notes, notation, hands)}
          </span>
        ) : null}
      </p>

      <MelodyRoll
        notes={notes}
        hands={hands}
        meter={piece.meter}
        currentAt={step?.at ?? null}
        playBeat={player.beat}
        notation={notation}
        onSeek={variant === "full" ? seek : undefined}
        firstBar={piece.firstBar}
        height={variant === "full" ? 200 : 140}
        maxHeight={variant === "full" ? undefined : 210}
      />

      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button variant="outline" size="xl" onClick={listen}>
          {player.playing ? (
            <>
              <SquareIcon data-icon="inline-start" /> Parar
            </>
          ) : (
            <>
              <Volume2Icon data-icon="inline-start" /> Ouvir
            </>
          )}
        </Button>
        {(judge.index > 0 || judge.done) && (
          <Button
            variant="ghost"
            size="xl"
            onClick={() => {
              player.stop()
              judge.restart()
            }}
          >
            <RotateCcwIcon data-icon="inline-start" /> Recomeçar
          </Button>
        )}
        {variant === "full" && bar != null && (
          <span className="text-lg text-muted-foreground tabular-nums">
            Compasso {bar} de {bars}
          </span>
        )}
      </div>
    </div>
  )
}
