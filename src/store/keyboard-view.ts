import { useEffect } from "react"
import { create } from "zustand"

import type { TutorNote } from "@/lib/music/tutor"

/**
 * What a page wants the shared keyboard (bottom dock) to show.
 *  - scale: faint highlight (notes available)
 *  - root: tonic / chord root
 *  - target: notes to play
 *  - next: the next note in a sequence (pulses)
 *  - done: already played in a sequence
 */
export type MarkTone = "scale" | "root" | "target" | "next" | "done" | "finger"

export interface KeyMark {
  tone: MarkTone
  label?: string
  /** suggested finger (1 = polegar … 5 = mindinho), drawn as a small badge */
  finger?: number
}

export type Marks = Record<number, KeyMark>

export interface KeyboardView {
  /** Hide note names for unprompted recall, keeping accessible key names. */
  hideLabels?: boolean
  marks: Marks
  /** Absent outside guided practice. An empty array keeps the dock steady through rests. */
  tutor?: TutorNote[]
  /** Notes demonstrated by the app, separate from the keys held by the player. */
  preview?: number[]
  /**
   * When set, held keys are judged: green if their pitch class is in the set,
   * red otherwise. Null = neutral color.
   */
  judgePcs: number[] | null
  /** exact MIDI notes also considered correct while judging */
  judgeMidis?: number[] | null
  /** label for held keys: note name relative to this spelling map (pc → label) */
  heldLabels?: Record<number, string>
}

const EMPTY: KeyboardView = { marks: {}, judgePcs: null }

export const useKeyboardView = create<KeyboardView>()(() => EMPTY)

/**
 * Drives the bottom keyboard. Only one enabled caller should exist at a time;
 * pass enabled=false to hand the keyboard to a child (e.g. a practice widget).
 */
export function useKeyboardDisplay(view: Partial<KeyboardView> | null, enabled = true) {
  useEffect(() => {
    if (!enabled) return
    useKeyboardView.setState({ ...EMPTY, ...(view ?? {}) }, true)
    return () => useKeyboardView.setState(EMPTY, true)
  }, [view, enabled])
}

/** Three octaves around middle C: big keys for lessons and exercises. */
export const FOCUS_RANGE: [number, number] = [48, 84]

/** Optional zoom for the bottom keyboard. */
export const useKeyboardZoom = create<{ range: [number, number] | null }>()(() => ({ range: null }))

/** Zooms the bottom keyboard in while the calling page is mounted. */
export function useFocusKeyboard(start = FOCUS_RANGE[0], end = FOCUS_RANGE[1]) {
  useEffect(() => {
    useKeyboardZoom.setState({ range: [start, end] })
    return () => useKeyboardZoom.setState({ range: null })
  }, [start, end])
}

/**
 * How the dock shows up. bare: no info strip, so something can sit right on the keys (the falling notes).
 * hidden: no keyboard at all (a menu that needs the whole screen).
 */
export const useDockBare = create<{ bare: boolean; hidden: boolean }>()(() => ({ bare: false, hidden: false }))

/** The dock is bare (no info strip, no top border) while the calling page is mounted. */
export function useBareDock(enabled = true) {
  useEffect(() => {
    if (!enabled) return
    useDockBare.setState({ bare: true })
    return () => useDockBare.setState({ bare: false })
  }, [enabled])
}

/** No keyboard while the calling page is mounted. */
export function useHideDock(enabled = true) {
  useEffect(() => {
    if (!enabled) return
    useDockBare.setState({ hidden: true })
    return () => useDockBare.setState({ hidden: false })
  }, [enabled])
}
