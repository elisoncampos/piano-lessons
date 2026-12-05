import { useCallback, useMemo } from "react"

import { fitToRange, hasHand, type Hands, type Piece } from "@/lib/music/melody"
import { keyboardRange, useSettings } from "@/store/settings"
import { useSongs, type SongPractice } from "@/store/songs"

/** The hands a song can be practiced with. */
export function handOptions(notes: Piece["notes"]): Hands[] {
  return (["right", "left", "both"] as Hands[]).filter((h) =>
    h === "both" ? hasHand(notes, "right") && hasHand(notes, "left") : hasHand(notes, h)
  )
}

/** How a song is set up to play (mode, hands, speed, metronome), remembered per song. */
export function useSongPractice(piece: Piece) {
  const keyboardSize = useSettings((s) => s.keyboardSize)
  const prefs = useSongs((s) => s.practice[piece.id])
  const setPractice = useSongs((s) => s.setPractice)
  const notes = useMemo(() => fitToRange(piece.notes, keyboardRange(keyboardSize)), [piece, keyboardSize])
  const options = useMemo(() => handOptions(notes), [notes])
  const set = useCallback((patch: SongPractice) => setPractice(piece.id, patch), [piece.id, setPractice])
  return {
    notes,
    options,
    hands: prefs?.hands && options.includes(prefs.hands) ? prefs.hands : (options[0] ?? "right"),
    mode: prefs?.mode ?? "wait",
    speed: prefs?.speed ?? 1,
    metronome: prefs?.metronome ?? false,
    set,
  }
}
