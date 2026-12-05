import { evennessScore } from "@/lib/evenness"
import { cn } from "@/lib/utils"

export interface Gap {
  /** milliseconds between two notes */
  ms: number
  /** "E → F" */
  label: string
  /** the hand moved here (thumb under / finger over) */
  crossing: boolean
}

/**
 * How even a run was: one bar per gap between notes (taller = waited longer),
 * the hand moves in amber, and a line at the average.
 */
export function Evenness({ gaps, className }: { gaps: Gap[]; className?: string }) {
  if (gaps.length < 2) return null
  const ms = gaps.map((g) => g.ms)
  const mean = ms.reduce((a, b) => a + b, 0) / ms.length
  const max = Math.max(...ms, mean * 1.5)
  const score = evennessScore(ms)
  const slowest = gaps.reduce((a, g) => (g.ms > a.ms ? g : a), gaps[0])
  const perMinute = Math.round(60000 / mean)
  const H = 72

  const verdict =
    score >= 85
      ? "Bem regular. Dá para tentar um pouco mais rápido."
      : slowest.ms > mean * 1.4
        ? slowest.crossing
          ? `O tropeço foi em ${slowest.label}, na troca de posição da mão. Treine só essa passagem, devagar.`
          : `O tropeço foi em ${slowest.label}. Toque mais devagar, sem parar nessa nota.`
        : "Ainda desigual. Toque mais devagar, como se fosse um relógio."

  return (
    <div className={cn("flex w-full max-w-xl flex-col items-center gap-3", className)}>
      <p className="flex items-baseline gap-3">
        <span
          className={cn(
            "text-4xl font-semibold tabular-nums",
            score >= 85 ? "text-emerald-500" : score >= 65 ? "text-amber-500" : "text-rose-500"
          )}
        >
          {score}%
        </span>
        <span className="text-lg text-muted-foreground">de regularidade · {perMinute} notas por minuto</span>
      </p>
      <div className="relative flex w-full items-end gap-1" style={{ height: H }} role="img" aria-label={verdict}>
        {gaps.map((g, i) => (
          <div
            key={i}
            title={`${g.label}: ${Math.round(g.ms)} ms`}
            className={cn("min-w-1 flex-1 rounded-t-sm", g.crossing ? "bg-amber-500" : "bg-muted-foreground/40")}
            style={{ height: Math.max(4, (g.ms / max) * H) }}
          />
        ))}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 border-t border-dashed border-foreground/40"
          style={{ bottom: (mean / max) * H }}
        />
      </div>
      <p className="text-base text-pretty text-muted-foreground">
        <span className="mr-1.5 inline-block size-2.5 rounded-full bg-amber-500" aria-hidden />a mão muda de posição ·
        tracejado: a média
      </p>
      <p className="text-lg text-balance">{verdict}</p>
    </div>
  )
}
