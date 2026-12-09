import { PartyPopperIcon } from "lucide-react"
import { useState } from "react"

import { RestartButton } from "@/components/game/hotkeys"
import { NoteChip } from "@/components/music/note-chip"
import { cn } from "@/lib/utils"
import { ChordTarget } from "./chord-target"
import type { TargetItem } from "./chord-item"

interface ChordSequenceProps {
  items: TargetItem[]
  onComplete?: (errors: number) => void
  defaultHint?: boolean
  className?: string
  /** hide the built-in completion screen (parent handles it) */
  hideDone?: boolean
}

/** Walks through a list of chord targets, one at a time. Re-mount (key) to restart with new items. */
export function ChordSequence({ items, onComplete, defaultHint, className, hideDone }: ChordSequenceProps) {
  const [index, setIndex] = useState(0)
  const [errors, setErrors] = useState(0)
  const [hintDefault] = useState(defaultHint ?? false)
  const finished = index >= items.length

  /** bumped on each restart, so the chord being asked starts over too (its last miss goes away) */
  const [attempt, setAttempt] = useState(0)
  const restart = () => {
    setIndex(0)
    setErrors(0)
    setAttempt((a) => a + 1)
  }

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="flex flex-wrap items-center gap-1.5">
        {items.map((it, i) => (
          <NoteChip
            key={i}
            name={it.chip}
            className="min-w-10 px-2 py-1 [&>span:first-child]:text-sm"
            tone={i < index ? "done" : i === index ? "next" : "muted"}
            onClick={() => setIndex(i)}
          />
        ))}
        <span className="ml-auto flex items-center gap-2 text-sm">
          <span className={cn("tabular-nums", errors ? "text-rose-500" : "text-muted-foreground")}>
            {errors} erro{errors === 1 ? "" : "s"}
          </span>
          <RestartButton variant="ghost" size="sm" disabled={index === 0 && errors === 0} onRestart={restart} />
        </span>
      </div>
      {finished ? (
        !hideDone && (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-emerald-500/50 bg-emerald-500/5 p-8 text-center">
            <PartyPopperIcon className="size-8 text-emerald-500" />
            <div className="text-lg font-semibold">
              Sequência completa{errors === 0 ? " sem erros!" : ` com ${errors} erro${errors > 1 ? "s" : ""}.`}
            </div>
            <RestartButton label="Fazer de novo" variant="default" size="lg" onRestart={restart} />
          </div>
        )
      ) : (
        <ChordTarget
          key={`${attempt}-${index}`}
          {...items[index]}
          defaultHint={hintDefault}
          onMiss={() => setErrors((e) => e + 1)}
          onAdvance={() => {
            const next = index + 1
            setIndex(next)
            if (next >= items.length) onComplete?.(errors)
          }}
        />
      )}
    </div>
  )
}
