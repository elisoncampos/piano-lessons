import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react"

import { cn } from "@/lib/utils"

/**
 * A slide deck: one slide at a time, sized to the space it has (no page scroll),
 * moving right to the next slide and left to the previous one.
 * Wheel / trackpad, arrow keys and swipes all move it.
 */

const EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)"
const EASE_IN = "cubic-bezier(0.4, 0, 1, 1)"
/** below this a slide gets hard to read, so it scrolls instead of shrinking */
const MIN_SCALE = 0.65

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** Where the arrows belong to something else (a slider, a menu, a text field). */
const WIDGETS =
  "input, textarea, select, [contenteditable='true'], [role=slider], [role=listbox], [role=option], [role=menu], [role=menuitem], [role=radiogroup], [role=radio], [role=tablist], [role=tab], [role=combobox], [role=dialog]"

/** The pieces that cascade in: those marked [data-stagger], or else the slide's top-level blocks. */
function staggerItems(slide: HTMLElement): HTMLElement[] {
  const marked = slide.querySelectorAll<HTMLElement>("[data-stagger]")
  if (marked.length) return [...marked]
  const content = slide.querySelector<HTMLElement>("[data-deck-content]")
  return content ? ([...content.children] as HTMLElement[]) : []
}

/** dir: 1 = coming from the right (next), -1 = from the left (back), 0 = first appearance */
function enter(slide: HTMLElement, dir: number) {
  if (reducedMotion()) {
    slide.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease-out" })
    return
  }
  staggerItems(slide).forEach((el, i) => {
    const k = Math.min(i, 7)
    const from = dir === 0 ? `translateY(${14 + k * 4}px)` : `translateX(${dir * (80 + k * 22)}px)`
    el.animate(
      [
        { transform: from, opacity: 0, filter: "blur(6px)" },
        { transform: "none", opacity: 1, filter: "blur(0px)" },
      ],
      { duration: dir === 0 ? 700 : 640, delay: (dir === 0 ? 40 : 140) + k * 45, easing: EASE_OUT, fill: "backwards" }
    )
  })
}

/** The old slide keeps its look while it slides out, on a layer of its own. */
function leave(slide: HTMLElement, layer: HTMLElement, dir: number) {
  if (reducedMotion()) return
  slide.inert = true
  layer.appendChild(slide)
  // gone (opacity) before the new slide's title arrives, still drifting (transform) as it fades
  const anim = slide.animate(
    [
      { transform: "none", opacity: 1, filter: "blur(0px)" },
      { opacity: 0, filter: "blur(6px)", offset: 0.6 },
      { transform: `translateX(${-dir * 96}px)`, opacity: 0, filter: "blur(6px)" },
    ],
    { duration: 280, easing: EASE_IN, fill: "forwards" }
  )
  const done = () => slide.remove()
  anim.finished.then(done, done)
}

/** "Not yet": a small push in the asked direction and back. */
function bump(slide: HTMLElement, dir: number) {
  if (reducedMotion()) return
  slide.animate(
    [
      { transform: "none" },
      { transform: `translateX(${-dir * 22}px)`, offset: 0.3 },
      { transform: `translateX(${dir * 5}px)`, offset: 0.7 },
      { transform: "none" },
    ],
    { duration: 460, easing: "ease-out" }
  )
}

/** Whether the wheel should scroll something inside the slide instead of moving the deck. */
function scrollsInside(target: EventTarget | null, stage: HTMLElement, delta: number, horizontal: boolean) {
  for (let el = target instanceof Element ? target : null; el && el !== stage; el = el.parentElement) {
    if (!(el instanceof HTMLElement)) continue
    const overflow = getComputedStyle(el)[horizontal ? "overflowX" : "overflowY"]
    if (overflow !== "auto" && overflow !== "scroll") continue
    const pos = horizontal ? el.scrollLeft : el.scrollTop
    const max = horizontal ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight
    if (max > 1 && (delta > 0 ? pos < max - 1 : pos > 0)) return true
  }
  return false
}

/** One slide: centered, and shrunk a little if it doesn't fit. */
function Slide({ children, className, contentClassName }: { children: ReactNode; className?: string; contentClassName?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState({ scale: 1, scroll: false })

  useLayoutEffect(() => {
    const slide = box.current
    const inner = content.current
    if (!slide || !inner) return
    const measure = () => {
      const s = getComputedStyle(slide)
      const room = slide.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom)
      const need = inner.offsetHeight
      const scale = need > room && room > 0 ? Math.floor((room / need) * 1000) / 1000 : 1
      const next = scale >= MIN_SCALE ? { scale, scroll: false } : { scale: 1, scroll: true }
      setFit((f) => (f.scale === next.scale && f.scroll === next.scroll ? f : next))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(slide)
    ro.observe(inner)
    return () => ro.disconnect()
  }, [])

  return (
    <div
      ref={box}
      data-deck-slide
      className={cn(
        "absolute inset-0 flex flex-col items-center px-4 py-4 sm:px-6",
        fit.scroll ? "justify-start overflow-y-auto" : "justify-center overflow-hidden",
        className
      )}
    >
      <div
        ref={content}
        data-deck-content
        className={cn("w-full shrink-0", contentClassName)}
        style={fit.scale < 1 ? { transform: `scale(${fit.scale})` } : undefined}
      >
        {children}
      </div>
    </div>
  )
}

export function Deck({
  index,
  children,
  onPrev,
  onNext,
  label,
  className,
  slideClassName,
  contentClassName,
}: {
  /** which slide is showing; changing it slides the deck (higher = to the right) */
  index: number
  /** the current slide */
  children: ReactNode
  /** leave out when there's nothing before */
  onPrev?: () => void
  /** leave out when you can't move on (yet) */
  onNext?: () => void
  label?: string
  className?: string
  slideClassName?: string
  /** the slide's content box: width, alignment, gaps */
  contentClassName?: string
}) {
  const stage = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const shown = useRef<{ node: HTMLElement | null; index: number }>({ node: null, index })

  // the slide changed: the old one slides out, the new one cascades in
  useLayoutEffect(() => {
    const node = stage.current?.querySelector<HTMLElement>(":scope > [data-deck-slide]") ?? null
    const prev = shown.current
    shown.current = { node, index }
    if (!node || prev.node === node) return
    if (!prev.node) return enter(node, 0)
    const dir = index >= prev.index ? 1 : -1
    if (layer.current) leave(prev.node, layer.current, dir)
    enter(node, dir)
  }, [index])

  const nav = useRef({ onPrev, onNext })
  useEffect(() => {
    nav.current = { onPrev, onNext }
  })
  const go = useCallback((dir: 1 | -1) => {
    const move = dir > 0 ? nav.current.onNext : nav.current.onPrev
    if (move) move()
    else if (shown.current.node) bump(shown.current.node, dir)
  }, [])

  // ← →, Page Up / Page Down
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
      const dir = e.key === "ArrowRight" || e.key === "PageDown" ? 1 : e.key === "ArrowLeft" || e.key === "PageUp" ? -1 : 0
      if (!dir || (e.target instanceof Element && e.target.closest(WIDGETS))) return
      e.preventDefault()
      go(dir)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [go])

  // wheel / trackpad: one gesture = one slide, however long its momentum lasts
  useEffect(() => {
    const el = stage.current
    if (!el) return
    let sum = 0
    let locked = false
    let quiet = 0
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return // pinch zoom
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1
      const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY)
      const delta = (horizontal ? e.deltaX : e.deltaY) * unit
      if (!delta || scrollsInside(e.target, el, delta, horizontal)) return
      e.preventDefault() // also keeps a sideways swipe from going back in history
      window.clearTimeout(quiet)
      quiet = window.setTimeout(() => {
        locked = false
        sum = 0
      }, 180)
      if (locked) return
      if (Math.sign(delta) !== Math.sign(sum)) sum = 0
      sum += delta
      if (Math.abs(sum) < 40) return
      locked = true
      sum = 0
      go(delta > 0 ? 1 : -1)
    }
    el.addEventListener("wheel", onWheel, { passive: false })
    return () => {
      el.removeEventListener("wheel", onWheel)
      window.clearTimeout(quiet)
    }
  }, [go])

  // touch: swipe left for next, right for back
  useEffect(() => {
    const el = stage.current
    if (!el) return
    let start: { x: number; y: number; id: number } | null = null
    const down = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") start = { x: e.clientX, y: e.clientY, id: e.pointerId }
    }
    const up = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return
      const dx = e.clientX - start.x
      const dy = e.clientY - start.y
      start = null
      if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? 1 : -1)
    }
    const cancel = () => (start = null)
    el.addEventListener("pointerdown", down)
    el.addEventListener("pointerup", up)
    el.addEventListener("pointercancel", cancel)
    return () => {
      el.removeEventListener("pointerdown", down)
      el.removeEventListener("pointerup", up)
      el.removeEventListener("pointercancel", cancel)
    }
  }, [go])

  return (
    <div
      ref={stage}
      role="region"
      aria-roledescription="slides"
      aria-label={label}
      className={cn("relative min-h-0 flex-1 touch-pan-y overflow-hidden [container:deck/size]", className)}
    >
      <div ref={layer} aria-hidden className="pointer-events-none absolute inset-0" />
      <Slide key={index} className={slideClassName} contentClassName={contentClassName}>
        {children}
      </Slide>
    </div>
  )
}
