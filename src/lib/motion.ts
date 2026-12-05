import { useLayoutEffect, useRef, type CSSProperties } from "react"

/** The user asked the system for less motion. */
export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** Base classes for a block that eases in on mount; stagger it with `delay(ms)`. */
export const ENTER = "animate-in fade-in fill-mode-both duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
export const delay = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` })

/**
 * Before a route change that should animate (list ⇄ song): tells the CSS which
 * way the screen moves. See the view-transition rules in index.css.
 */
export function viewTransitionTo(direction: "in" | "back") {
  document.documentElement.dataset.vt = direction
  return !reducedMotion()
}

/** Plays a WAAPI animation on an element each time `trigger` changes (not on mount). */
export function usePop<T extends HTMLElement>(trigger: unknown, keyframes: Keyframe[], duration = 260) {
  const ref = useRef<T>(null)
  const first = useRef(true)
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (reducedMotion()) return
    ref.current?.animate(keyframes, { duration, easing: "cubic-bezier(0.16, 1, 0.3, 1)" })
    // keyframes are a constant per call site
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger])
  return ref
}
