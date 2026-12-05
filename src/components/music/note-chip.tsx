import type { ReactNode } from "react"

import { usePop } from "@/lib/motion"
import { cn } from "@/lib/utils"

type Tone = "default" | "root" | "done" | "next" | "wrong" | "muted"

const TONES: Record<Tone, string> = {
  default: "bg-card ring-foreground/10",
  root: "bg-amber-400/15 ring-amber-500/50 text-amber-900 dark:text-amber-200",
  done: "bg-emerald-500/15 ring-emerald-500/50 text-emerald-900 dark:text-emerald-200",
  next: "bg-violet-500/15 ring-violet-500/60 text-violet-900 dark:text-violet-200 animate-pulse",
  wrong: "bg-rose-500/15 ring-rose-500/50 text-rose-900 dark:text-rose-200",
  muted: "bg-muted/50 ring-transparent text-muted-foreground",
}

interface NoteChipProps {
  name: ReactNode
  sub?: ReactNode
  tone?: Tone
  size?: "md" | "lg"
  className?: string
  onClick?: () => void
}

/** a note that's just been played right pops; a wrong one shakes */
const POP: Partial<Record<Tone, Keyframe[]>> = {
  done: [{ transform: "scale(1.18)" }, { transform: "none" }],
  wrong: [{ transform: "translateX(-4px)" }, { transform: "translateX(4px)" }, { transform: "translateX(-2px)" }, { transform: "none" }],
}

/** A note name with an optional caption below (degree, interval...). */
export function NoteChip({ name, sub, tone = "default", size = "md", className, onClick }: NoteChipProps) {
  const Comp = onClick ? "button" : "div"
  const ref = usePop<HTMLButtonElement & HTMLDivElement>(tone, POP[tone] ?? [], 380)
  return (
    <Comp
      ref={ref}
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        "flex min-w-12 flex-col items-center gap-0.5 rounded-lg px-2.5 py-1.5 ring-1 transition-[color,background-color,box-shadow] duration-300",
        onClick && "hover:bg-muted",
        TONES[tone],
        className
      )}
    >
      <span className={cn("leading-tight font-semibold", size === "lg" ? "text-xl" : "text-lg")}>{name}</span>
      {sub != null && (
        <span className={cn("leading-none text-muted-foreground", size === "lg" ? "text-sm" : "text-xs")}>{sub}</span>
      )}
    </Comp>
  )
}
