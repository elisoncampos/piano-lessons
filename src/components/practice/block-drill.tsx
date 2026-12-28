import { CheckIcon } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"

import { RestartButton } from "@/components/game/hotkeys"
import { NoteChip } from "@/components/music/note-chip"
import { cn } from "@/lib/utils"
import { joinList, mod12, type Hand } from "@/lib/music"
import { position } from "@/lib/music/tutor"
import { useInput } from "@/store/input"
import { useKeyboardDisplay, type Marks } from "@/store/keyboard-view"

export interface Block {
  /** MIDI notes, ascending */
  notes: number[]
  fingers: number[]
}

/**
 * "Blocking": each hand position of a scale played at once, like a chord,
 * so the hand learns where every finger goes before playing it note by note.
 */
export function BlockDrill({
  blocks,
  hand,
  nameOf,
  onComplete,
  className,
}: {
  blocks: Block[]
  hand: Hand
  /** MIDI → note name in the scale's spelling */
  nameOf: (midi: number) => string
  onComplete?: () => void
  className?: string
}) {
  const held = useInput((s) => s.held)
  const [index, setIndex] = useState(0)
  /** the position whose keys were all down at once */
  const [hitAt, setHitAt] = useState<number | null>(null)
  const done = index >= blocks.length
  const block = blocks[Math.min(index, blocks.length - 1)]
  const pcs = useMemo(() => [...new Set(block.notes.map(mod12))], [block])

  const status = useMemo(() => {
    if (!held.length) return { kind: "idle" as const, missing: [] as number[], extra: [] as number[] }
    const want = new Set(pcs)
    const got = new Set(held.map(mod12))
    const missing = [...want].filter((x) => !got.has(x))
    const extra = [...got].filter((x) => !want.has(x))
    return { kind: extra.length ? ("wrong" as const) : missing.length ? ("partial" as const) : ("ok" as const), missing, extra }
  }, [held, pcs])

  if (!done && hitAt !== index && status.kind === "ok") setHitAt(index)
  const hit = hitAt === index

  // next position once the keys are released
  const finished = useRef(false)
  useEffect(() => {
    if (!hit || held.length) return
    const t = window.setTimeout(() => setIndex((i) => i + 1), 250)
    return () => window.clearTimeout(t)
  }, [hit, held.length])
  useEffect(() => {
    if (done && !finished.current) {
      finished.current = true
      onComplete?.()
    }
  }, [done, onComplete])

  const view = useMemo(() => {
    const marks: Marks = {}
    blocks.forEach((b, k) =>
      b.notes.forEach((m, i) => {
        const current = k === index && !done
        if (!current && marks[m]) return
        marks[m] = {
          tone: done || k < index ? "done" : current ? "target" : "scale",
          label: nameOf(m),
          finger: current ? b.fingers[i] : undefined,
        }
      })
    )
    return { marks, judgePcs: done ? null : pcs, tutor: done ? [] : position(hand, block.notes, block.fingers) }
  }, [blocks, index, done, pcs, nameOf, hand, block])
  useKeyboardDisplay(view)

  const names = (ms: number[]) => joinList(ms.map(nameOf))
  const pcName = (pc: number) => nameOf(block.notes.find((m) => mod12(m) === pc) ?? 60 + pc)

  return (
    <div className={cn("flex w-full flex-col items-center gap-5", className)}>
      <p role="status" className="flex min-h-9 items-center text-center text-2xl font-medium text-balance">
        {done ? (
          <span className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
            <CheckIcon className="size-7" />
            {blocks.length === 1 ? "A posição está no lugar." : `As ${blocks.length} posições estão no lugar.`}
          </span>
        ) : hit ? (
          <span className="text-emerald-600 dark:text-emerald-400">Isso! Solte as teclas.</span>
        ) : status.kind === "wrong" ? (
          <span className="text-rose-600 dark:text-rose-400">
            {joinList(status.extra.map((pc) => nameOf(60 + pc)))} não faz parte. Tente de novo.
          </span>
        ) : status.kind === "partial" ? (
          <span className="text-muted-foreground">Quase! Falta {joinList(status.missing.map(pcName))}.</span>
        ) : (
          <span>
            {block.notes.length === 1
              ? `${nameOf(block.notes[0])}, com o dedo ${block.fingers[0]}.`
              : `${names(block.notes)} juntos, com ${joinList(block.fingers.map(String))}.`}
          </span>
        )}
      </p>

      <ol className="flex flex-wrap items-start justify-center gap-4" aria-label="Posições">
        {blocks.map((b, k) => (
          <li key={k} className="flex flex-col items-center gap-2">
            <div
              className={cn(
                "flex gap-1 rounded-xl p-1.5 ring-1 transition-colors",
                k === index && !done ? "ring-2 ring-violet-500/70" : "ring-border"
              )}
            >
              {b.notes.map((m, i) => (
                <NoteChip
                  key={m}
                  name={nameOf(m)}
                  sub={b.fingers[i]}
                  className="min-w-11 px-1.5"
                  tone={done || k < index ? "done" : k === index ? "default" : "muted"}
                />
              ))}
            </div>
            <span className="text-sm text-muted-foreground">
              {blocks.length > 1 ? `${k + 1}ª posição` : "posição"}
            </span>
          </li>
        ))}
      </ol>

      <RestartButton
        variant="ghost"
        size="lg"
        disabled={index === 0 && hitAt == null}
        onRestart={() => {
          setIndex(0)
          setHitAt(null)
        }}
      />
    </div>
  )
}
