import { CheckIcon, EyeIcon, EyeOffIcon, XIcon } from "lucide-react"
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"

import { HotkeyButton } from "@/components/game/hotkeys"
import { HandGuide } from "@/components/music/hand-guide"
import { useChordJudge } from "@/hooks/use-judges"
import { usePop } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { formatNote, mod12, neutralSpelling } from "@/lib/music/notes"
import { chordTutor } from "@/lib/music/tutor"
import { useInput } from "@/store/input"
import { useKeyboardDisplay, type Marks } from "@/store/keyboard-view"
import { describePlayed } from "./chord-item"
import { useSettings } from "@/store/settings"

interface ChordTargetProps {
  prompt: ReactNode
  caption?: ReactNode
  /** target pitch classes */
  pcs: number[]
  bassPc?: number | null
  /** pc → note name, used in messages and on held keys */
  spelling: Record<number, string>
  /** marks shown when the hint is on */
  hintMarks: Marks
  /** suggested voicing (MIDI), for the hand-position hint */
  notes?: number[]
  defaultHint?: boolean
  onSuccess?: (assisted: boolean) => void
  onMiss?: (played: number[]) => void
  /** called after a success once every key is released */
  onAdvance?: () => void
  /** extra actions next to the hint toggle */
  actions?: ReactNode
  size?: "md" | "lg"
}

/** One "play this" target with live feedback. Re-mount it (key) for each new target. */
export function ChordTarget({
  prompt,
  caption,
  pcs,
  bassPc = null,
  spelling,
  hintMarks,
  notes,
  defaultHint = false,
  onSuccess,
  onMiss,
  onAdvance,
  actions,
  size = "lg",
}: ChordTargetProps) {
  const { notation, chordStyle } = useSettings()
  const [hint, setHint] = useState(defaultHint)
  const assisted = useRef(defaultHint)
  const [done, setDone] = useState(false)
  const [miss, setMiss] = useState<string | null>(null)
  const held = useInput((s) => s.held)

  const judge = useChordJudge({
    target: pcs,
    bassPc,
    onSuccess: () => {
      setDone(true)
      setMiss(null)
      onSuccess?.(assisted.current)
    },
    onMiss: (played) => {
      setMiss(describePlayed(played, chordStyle, notation))
      onMiss?.(played)
    },
  })

  const advanced = useRef(false)
  useEffect(() => {
    if (done && held.length === 0 && !advanced.current) {
      advanced.current = true
      onAdvance?.()
    }
  }, [done, held.length, onAdvance])

  const view = useMemo(
    () => ({
      marks: hint || done ? hintMarks : {},
      tutor: (hint || done) && notes ? chordTutor(notes) : undefined,
      judgePcs: pcs,
      heldLabels: spelling,
    }),
    [hint, done, hintMarks, pcs, spelling, notes]
  )
  useKeyboardDisplay(view)

  const names = (xs: number[]) => xs.map((pc) => spelling[pc] ?? formatNote(neutralSpelling(pc), notation)).join(", ")

  // the prompt pops when it's played right; the box shakes on each miss
  const promptRef = usePop<HTMLDivElement>(done, done ? [{ transform: "scale(1.08)" }, { transform: "none" }] : [], 420)
  const boxRef = usePop<HTMLDivElement>(
    miss,
    miss ? [{ transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(-3px)" }, { transform: "none" }] : [],
    380
  )

  let message: ReactNode
  if (done) {
    message = (
      <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
        <CheckIcon className="size-6" /> Isso! {onAdvance ? "Solte as teclas para continuar." : ""}
      </span>
    )
  } else if (judge.status === "wrong") {
    message = (
      <span className="text-rose-600 dark:text-rose-400">
        {names(judge.extra)} não faz parte do acorde.
      </span>
    )
  } else if (judge.status === "partial") {
    message = (
      <span className="text-muted-foreground">
        Quase! Falta{judge.missing.length > 1 ? "m" : ""} {names(judge.missing)}.
      </span>
    )
  } else if (judge.status === "inversion" && bassPc != null) {
    message = (
      <span className="text-amber-600 dark:text-amber-400">
        Notas certas! Agora o {spelling[mod12(bassPc)]} tem que ficar embaixo.
      </span>
    )
  } else if (miss) {
    message = (
      <span className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
        <XIcon className="size-6" /> Você tocou {miss}. Tente de novo.
      </span>
    )
  } else {
    message = <span className="text-muted-foreground">Sua vez: toque no teclado.</span>
  }

  return (
    // a new target (it's re-mounted for each one) rises into place
    <div
      ref={boxRef}
      className={cn(
        "flex animate-in flex-col items-center gap-4 rounded-2xl border p-8 text-center transition-colors duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] fade-in zoom-in-[0.97] slide-in-from-bottom-2",
        done && "animate-pulse-ring border-emerald-500/60 bg-emerald-500/5",
        !done && judge.status === "wrong" && "border-rose-500/50"
      )}
    >
      <div
        ref={promptRef}
        className={cn(
          "leading-none font-semibold tracking-tight",
          size === "lg" ? "text-7xl md:text-8xl" : "text-5xl"
        )}
      >
        {prompt}
      </div>
      {caption && <div className="text-xl text-muted-foreground">{caption}</div>}
      <div className="flex min-h-10 items-center text-xl font-medium">
        <span key={done ? "done" : miss ? `miss-${miss}` : judge.status} className="animate-in duration-300 fade-in slide-in-from-bottom-1">
          {message}
        </span>
      </div>
      {(hint || done) && notes && notes.length > 0 && (
        <div className="animate-in duration-300 fade-in slide-in-from-top-2">
          <HandGuide notes={notes} spelling={spelling} notation={notation} className="text-left" />
        </div>
      )}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <HotkeyButton hotkey="hint" variant="outline" size="xl" onPress={() => {
          assisted.current = true
          setHint((h) => !h)
        }}>
          {hint ? <EyeOffIcon data-icon="inline-start" /> : <EyeIcon data-icon="inline-start" />}
          {hint ? "Esconder a dica" : "Mostrar como tocar"}
        </HotkeyButton>
        {actions}
      </div>
    </div>
  )
}
