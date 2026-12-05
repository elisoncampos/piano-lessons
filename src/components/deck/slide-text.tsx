import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

// sizes follow the slide's room (cqh/cqw = % of the deck's height/width), so a slide never needs scrolling

/** The one idea of a slide. */
export function SlideTitle({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h1
      className={cn(
        "max-w-2xl text-[clamp(1.5rem,min(9cqh,7cqw),3rem)] leading-tight font-semibold tracking-tight text-balance",
        className
      )}
    >
      {children}
    </h1>
  )
}

/** One short supporting sentence. */
export function SlideLead({ children, className }: { children?: ReactNode; className?: string }) {
  if (!children) return null
  return (
    <p className={cn("max-w-xl text-[clamp(1rem,min(5cqh,4.5cqw),1.5rem)] text-balance text-muted-foreground", className)}>
      {children}
    </p>
  )
}
