import { useEffect } from "react"

import { noteOff, noteOn, releaseSource } from "@/store/input"
import { useSettings } from "@/store/settings"

/** Physical key codes → semitone offset from the base C (layout independent). */
export const KEY_MAP: Record<string, number> = {
  KeyA: 0,
  KeyW: 1,
  KeyS: 2,
  KeyE: 3,
  KeyD: 4,
  KeyF: 5,
  KeyT: 6,
  KeyG: 7,
  KeyY: 8,
  KeyH: 9,
  KeyU: 10,
  KeyJ: 11,
  KeyK: 12,
  KeyO: 13,
  KeyL: 14,
  KeyP: 15,
  Semicolon: 16,
  Quote: 17,
}

function isEditable(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  return !!target.closest("input, textarea, select, [contenteditable='true'], [role='combobox'], [role='listbox']")
}

/** Lets you play using the computer keyboard (A W S E D F T G Y H U J K...). Z / X shift octaves. */
export function useComputerKeyboard() {
  useEffect(() => {
    const down = new Map<string, number>()

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || isEditable(e.target)) return
      const { octave, set } = useSettings.getState()
      if (e.code === "KeyZ" || e.code === "KeyX") {
        const next = Math.max(1, Math.min(7, octave + (e.code === "KeyZ" ? -1 : 1)))
        if (next !== octave) {
          releaseSource("keyboard")
          down.clear()
          set({ octave: next })
        }
        e.preventDefault()
        return
      }
      const offset = KEY_MAP[e.code]
      if (offset === undefined || down.has(e.code)) return
      const midi = (octave + 1) * 12 + offset
      down.set(e.code, midi)
      noteOn(midi, 0.7, "keyboard")
      e.preventDefault()
    }

    const onKeyUp = (e: KeyboardEvent) => {
      const midi = down.get(e.code)
      if (midi === undefined) return
      down.delete(e.code)
      noteOff(midi, "keyboard")
    }

    const onBlur = () => {
      down.clear()
      releaseSource("keyboard")
    }

    window.addEventListener("keydown", onKeyDown)
    window.addEventListener("keyup", onKeyUp)
    window.addEventListener("blur", onBlur)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      window.removeEventListener("keyup", onKeyUp)
      window.removeEventListener("blur", onBlur)
    }
  }, [])
}
