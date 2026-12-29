import { cn } from "@/lib/utils"

export function Brand({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1680 336"
      role="img"
      aria-label="Diatônica"
      className={cn("aspect-[5/1] w-[128px] shrink-0", className)}
    >
      <use href="/diatonica.svg#logo" />
    </svg>
  )
}
