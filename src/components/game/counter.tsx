import { useLayoutEffect, useRef } from "react"

import { runtimeLocale } from "@/i18n/runtime"
import { reducedMotion } from "@/lib/motion"

function tag() {
  return runtimeLocale() === "en" ? "en-US" : "pt-BR"
}

const FORMAT = {
  int: (v: number) => Math.round(v).toLocaleString(tag()),
  fixed1: (v: number) => v.toLocaleString(tag(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  pct1: (v: number) =>
    `${(v * 100).toLocaleString(tag(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`,
}

/**
 * A number that rolls to its new value instead of jumping (score, BPM, stars).
 * Writes straight to the DOM, so a rolling score doesn't re-render anything.
 */
export function Counter({
  value,
  format = "int",
  from,
  duration = 450,
  delay: wait = 0,
  className,
}: {
  value: number
  format?: keyof typeof FORMAT
  /** roll up from here on mount (results: from 0) */
  from?: number
  duration?: number
  delay?: number
  className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const shown = useRef<number | null>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fmt = FORMAT[format]
    const start = shown.current ?? from ?? value
    if (start === value || reducedMotion()) {
      shown.current = value
      el.textContent = fmt(value)
      return
    }
    el.textContent = fmt(start)
    const t0 = performance.now() + wait
    let raf = 0
    const step = (now: number) => {
      const k = Math.max(0, Math.min(1, (now - t0) / duration))
      shown.current = start + (value - start) * (1 - (1 - k) ** 3)
      el.textContent = fmt(k < 1 ? shown.current : value)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value, format, from, duration, wait])

  return <span ref={ref} className={className} />
}
