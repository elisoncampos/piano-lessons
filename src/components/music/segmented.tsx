import { useLayoutEffect, useRef, type ReactNode } from "react"

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"

interface SegmentedProps<T extends string> {
  value: T
  onChange: (value: T) => void
  options: { value: T; label: ReactNode; title?: string }[]
  size?: "sm" | "default" | "lg"
  className?: string
  "aria-label"?: string
}

/** Puts the pill under the pressed option, sliding there or not. */
function placePill(el: HTMLElement | null, p: HTMLElement | null, slide: boolean) {
  if (!el || !p) return
  const on = el.querySelector<HTMLElement>('[aria-pressed="true"]')
  if (!on) {
    p.style.opacity = "0"
    return
  }
  p.style.transition = slide ? "" : "none"
  p.style.transform = `translateX(${on.offsetLeft}px)`
  p.style.width = `${on.offsetWidth}px`
  p.style.borderRadius = getComputedStyle(on).borderRadius
  p.style.opacity = "1"
}

/**
 * Single-choice toggle group that never ends up empty. The highlight is one
 * pill that slides to the picked option.
 */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  size = "sm",
  className,
  ...rest
}: SegmentedProps<T>) {
  const root = useRef<HTMLDivElement>(null)
  const pill = useRef<HTMLSpanElement>(null)
  const placed = useRef(false)

  // the pill slides to a new choice...
  useLayoutEffect(() => {
    placePill(root.current, pill.current, placed.current)
    placed.current = true
  }, [value])
  // ...and just follows when the buttons change size (a font loading, the window)
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const ro = new ResizeObserver(() => placePill(el, pill.current, false))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <ToggleGroup
      ref={root}
      value={[value]}
      onValueChange={(v) => {
        if (v[0]) onChange(v[0] as T)
      }}
      variant="outline"
      size={size}
      spacing={0}
      className={cn("relative", className)}
      aria-label={rest["aria-label"]}
    >
      <span
        ref={pill}
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 bg-primary opacity-0 transition-[transform,width,border-radius] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
      />
      {options.map((o) => (
        <ToggleGroupItem
          key={o.value}
          value={o.value}
          title={o.title}
          className={cn(
            "relative transition-[color,background-color,scale] duration-300 active:scale-[0.97] aria-pressed:bg-transparent aria-pressed:text-primary-foreground aria-pressed:hover:bg-transparent",
            size === "lg" && "h-11 px-4 text-base"
          )}
        >
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
