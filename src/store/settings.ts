import { create } from "zustand"
import { persist } from "zustand/middleware"

import type { ChordStyle } from "@/lib/music/chords"
import type { Notation } from "@/lib/music/notes"

export type KeyboardSize = 25 | 37 | 49 | 61 | 76 | 88
export type KeyLabels = "none" | "c" | "all"
export type DockHeight = "sm" | "md" | "lg"

function englishVisitor() {
  try {
    if (typeof location !== "undefined") {
      const path = location.pathname.replace(/\/+$/, "") || "/"
      if (path === "/en" || path.startsWith("/en/")) return true
    }
    return localStorage.getItem("diatonica-locale") === "en"
  } catch {
    return false
  }
}

export const KEYBOARD_RANGES: Record<KeyboardSize, [number, number]> = {
  25: [48, 72],
  37: [48, 84],
  49: [36, 84],
  61: [36, 96],
  76: [28, 103],
  88: [21, 108],
}

export interface Settings {
  notation: Notation
  chordStyle: ChordStyle
  keyboardSize: KeyboardSize
  keyLabels: KeyLabels
  dockHeight: DockHeight
  handTutor: boolean
  /** plays sound for mouse / computer keyboard */
  sound: boolean
  /** also plays sound for MIDI notes (useful for controllers without speakers) */
  midiEcho: boolean
  volume: number
  /** base octave for the computer keyboard ("A" key) */
  octave: number
  midiInput: string
  set: (patch: Partial<Omit<Settings, "set">>) => void
}

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      notation: "letter",
      chordStyle: englishVisitor() ? "intl" : "br",
      keyboardSize: 61,
      keyLabels: "c",
      dockHeight: "md",
      handTutor: true,
      sound: true,
      midiEcho: false,
      volume: 0.7,
      octave: 4,
      midiInput: "all",
      set: (patch) => set(patch),
    }),
    { name: "tonica-settings", version: 1 }
  )
)

export const keyboardRange = (size: KeyboardSize) => KEYBOARD_RANGES[size]
