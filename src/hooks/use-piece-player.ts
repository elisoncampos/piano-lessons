import { useCallback, useEffect, useRef, useState } from "react"

import { synth } from "@/lib/audio/synth"
import type { MelodyNote } from "@/lib/music/melody"

interface PlayOptions {
  bpm: number
  /** first beat to play */
  from?: number
  /** stop before this beat */
  to?: number
  /** 1 = written tempo, 0.6 = slower */
  speed?: number
  /** octave shift to apply */
  offset?: number
  /** For previews, only notify React at the start of each beat. */
  wholeBeats?: boolean
}

/** Plays notes back in rhythm and reports where the playhead is (in beats). */
export function usePiecePlayer() {
  const [beat, setBeat] = useState<number | null>(null)
  const raf = useRef(0)

  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current)
    synth.stopScheduled()
    setBeat(null)
  }, [])

  useEffect(
    () => () => {
      cancelAnimationFrame(raf.current)
      synth.stopScheduled()
    },
    []
  )

  const play = useCallback(
    (notes: MelodyNote[], { bpm, from = 0, to = Infinity, speed = 1, offset = 0, wholeBeats }: PlayOptions) => {
      cancelAnimationFrame(raf.current)
      synth.stopScheduled()
      const spb = 60 / (bpm * speed)
      const chosen = notes.filter((n) => n.at >= from - 1e-6 && n.at < to)
      if (!chosen.length) return
      const end = Math.max(...chosen.map((n) => n.at + n.dur))
      const start = synth.schedule(
        chosen.map((n) => ({
          at: (n.at - from) * spb,
          dur: n.dur * spb * 0.92,
          midi: n.midi + offset,
          velocity: n.hand === "left" ? 0.5 : 0.62,
        }))
      )
      const tick = () => {
        const b = from + (synth.now() - start) / spb
        if (b >= end) {
          setBeat(null)
          return
        }
        setBeat(Math.max(from, wholeBeats ? Math.floor(b) : b))
        raf.current = requestAnimationFrame(tick)
      }
      setBeat(from)
      raf.current = requestAnimationFrame(tick)
    },
    []
  )

  return { beat, playing: beat != null, play, stop }
}

/** Chords and arpeggios use the same audio clock as the tutor, without generating user input. */
export function useNotePreview() {
  const player = usePiecePlayer()
  const [sequence, setSequence] = useState<number[][]>([])
  const playNotes = (notes: number[], { duration = 1.2, arpeggio = 0 } = {}) => {
    const seconds = arpeggio || duration
    setSequence(arpeggio ? notes.map((m) => [m]) : [notes])
    player.play(
      notes.map((midi, i) => ({ midi, at: arpeggio ? i : 0, dur: duration / seconds, hand: "right" })),
      { bpm: 60 / seconds, wholeBeats: true }
    )
  }
  const index = player.beat
  const preview = index == null ? undefined : sequence[Math.min(index, sequence.length - 1)]
  return { playNotes, preview }
}
