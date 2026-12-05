import { StarIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { starColor } from "@/lib/game/difficulty"
import type { Grade } from "@/lib/game/song-game"
import { Counter } from "./counter"

const GRADE_CLASS: Record<Grade, string> = {
  SS: "text-amber-100 [text-shadow:0_0_18px_rgba(253,230,138,0.7)]",
  S: "text-amber-300 [text-shadow:0_0_14px_rgba(252,211,77,0.45)]",
  A: "text-emerald-400",
  B: "text-sky-400",
  C: "text-violet-400",
  D: "text-rose-400",
}

/** The result letter, rhythm-game style. */
export function GradeLetter({ grade, className }: { grade: Grade; className?: string }) {
  return (
    <span className={cn("font-black tracking-tighter italic", GRADE_CLASS[grade], className)} aria-label={`Nota ${grade}`}>
      {grade}
    </span>
  )
}

/** "★ 2.4", colored by difficulty. */
export function StarChip({ stars, className }: { stars: number; className?: string }) {
  const color = starColor(stars)
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold tabular-nums transition-[color,background-color] duration-500",
        className
      )}
      style={{ color, backgroundColor: `${color}1f` }}
      aria-label={`Dificuldade ${stars.toFixed(1)} estrelas`}
    >
      <StarIcon className="size-[1em] fill-current" aria-hidden />
      <Counter value={stars} format="fixed1" duration={400} />
    </span>
  )
}
