import { useEffect, useRef, useState } from "react"

import { useInput } from "@/store/input"

/** Where keys belong to the widget: typing, sliders, menus. */
const WIDGETS =
  "input, textarea, select, [contenteditable='true'], [role=combobox], [role=listbox], [role=slider], [role=menu], [role=menuitem]"
/** Space and Enter press these themselves. */
const PRESSABLE = "button, a[href], summary, [role=button], [role=link], [role=tab], [role=radio], [role=checkbox], [role=switch], [role=option]"

const activates = (e: KeyboardEvent) => e.code === "Space" || e.code === "Enter" || e.code === "NumpadEnter"

/**
 * The button that has focus only because it was clicked. (Chrome makes it match
 * :focus-visible as soon as a key is pressed, so that can't tell.)
 */
let clicked: Element | null = null
let watching = false
function watchClicks() {
  if (watching) return
  watching = true
  window.addEventListener("pointerdown", (e) => (clicked = e.target instanceof Element ? e.target.closest(PRESSABLE) : null), true)
  // focus that moved some other way (Tab, autofocus) is the keyboard's
  window.addEventListener(
    "focusin",
    (e) => {
      if (e.target !== clicked) clicked = null
    },
    true
  )
}

/**
 * Whether the key is for the focused element instead. A button reached with Tab keeps
 * Space and Enter; one that only has focus because it was clicked doesn't (after a click
 * on "Voltar", Space would go back a slide instead of playing).
 */
function belongsToFocus(e: KeyboardEvent) {
  if (!(e.target instanceof Element)) return false
  if (e.target.closest(WIDGETS)) return true
  const button = e.target.closest(PRESSABLE)
  return activates(e) && !!button && button !== clicked
}

/**
 * A shortcut on the computer keyboard (`code` is the physical key, e.g. "KeyR", or a few of them).
 * Returns whether the key is down right now, so its keycap can sink while it's held.
 *
 * Without an action the key only shows as pressed. Shortcuts stay quiet while a note
 * is held on the computer keyboard: R and I sit between the note keys, easy to brush.
 */
export function useHotkey(code: string | readonly string[], action?: (() => void) | false | null) {
  const [pressed, setPressed] = useState(false)
  const codes = typeof code === "string" ? code : code.join(" ")
  const run = useRef(action)
  useEffect(() => {
    run.current = action
  })

  useEffect(() => {
    watchClicks()
    const keys = codes.split(" ")
    const down = (e: KeyboardEvent) => {
      if (!keys.includes(e.code) || e.metaKey || e.ctrlKey || e.altKey || belongsToFocus(e)) return
      // two buttons on screen may share a key: the first one takes it, both keycaps sink
      const fire = e.defaultPrevented ? null : run.current
      if (fire) {
        e.preventDefault() // Space would scroll the page
        // and the clicked button would still get the keyup
        if (activates(e) && e.target instanceof HTMLElement && e.target.closest(PRESSABLE)) e.target.blur()
      }
      if (e.repeat) return
      const input = useInput.getState()
      if (input.lastSource === "keyboard" && input.held.length > 0) return
      setPressed(true)
      if (fire) fire()
    }
    const up = (e: KeyboardEvent) => {
      if (keys.includes(e.code)) setPressed(false)
    }
    const reset = () => setPressed(false)
    window.addEventListener("keydown", down)
    window.addEventListener("keyup", up)
    window.addEventListener("blur", reset)
    return () => {
      window.removeEventListener("keydown", down)
      window.removeEventListener("keyup", up)
      window.removeEventListener("blur", reset)
    }
  }, [codes])

  return pressed
}
