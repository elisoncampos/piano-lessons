import { useEffect, useRef, useState } from "react"

import type { MelodyNote, MelodyStep } from "@/lib/music/melody"
import { mod12 } from "@/lib/music/notes"
import { onNote, useInput, type NoteEvent } from "@/store/input"

export interface MelodyState {
  /** current step */
  index: number
  /** notes of the current step already pressed (as written in the piece) */
  got: number[]
  /** octave shift chosen by the first note played (multiple of 12) */
  offset: number | null
  errors: number
  done: boolean
  /** last wrong key pressed, as played */
  wrong: number | null
}

const initial = (index = 0, offset: number | null = null): MelodyState => ({
  index,
  got: [],
  offset,
  errors: 0,
  done: false,
  wrong: null,
})

interface Options {
  enabled?: boolean
  /** Restrict octave changes to ones that keep the whole exercise playable. */
  offsets?: number[]
  onAttack?: (index: number, time: number, wrong: number | null, separated?: boolean) => void
  /** One event per matched key, including individual chord notes and the chosen octave. */
  onMatch?: (index: number, note: MelodyNote, event: NoteEvent) => void
  /** called when the learner finishes step i (before moving to i + 1) */
  onStep?: (i: number, offset: number) => void
  onComplete?: (errors: number, offset: number) => void
}

/**
 * "Wait mode": the melody only moves on when every note of the current step
 * was pressed. The first note can be played in any octave; the rest follows it.
 * Remount (change the key) to start over with other steps.
 */
export function useMelodyJudge(steps: MelodyStep[], options: Options = {}) {
  const st = useRef<MelodyState>(initial())
  const [snap, setSnap] = useState<MelodyState>(initial)
  const cb = useRef(options)
  useEffect(() => {
    cb.current = options
  })

  useEffect(() => {
    return onNote((e) => {
      if (e.type !== "on" || cb.current.enabled === false) return
      const s = { ...st.current }
      const step = steps[s.index]
      if (s.done || !step) return
      const expected = step.notes.map((n) => n.midi)
      if (s.offset == null) {
        const match = expected.filter((m) => mod12(m) === mod12(e.midi) && (!cb.current.offsets || cb.current.offsets.includes(e.midi - m)))
          .sort((a, b) => Math.abs(a - e.midi) - Math.abs(b - e.midi))[0]
        if (match != null) s.offset = e.midi - match
      }
      const target = s.offset == null ? null : e.midi - s.offset
      if (target != null && expected.includes(target)) {
        if (!s.got.includes(target)) {
          const separated = s.got.some(midi => !useInput.getState().held.includes(midi + (s.offset ?? 0)))
          s.got = [...s.got, target]
          cb.current.onAttack?.(s.index, e.time, null, separated)
          cb.current.onMatch?.(s.index, step.notes[expected.indexOf(target)], e)
        }
        s.wrong = null
        if (s.got.length >= expected.length) {
          const finished = s.index
          s.index++
          s.got = []
          if (s.index >= steps.length) s.done = true
          st.current = s
          setSnap(s)
          cb.current.onStep?.(finished, s.offset ?? 0)
          if (s.done) cb.current.onComplete?.(s.errors, s.offset ?? 0)
          return
        }
      } else {
        cb.current.onAttack?.(s.index, e.time, e.midi)
        s.errors++
        s.wrong = e.midi
      }
      st.current = s
      setSnap(s)
    })
  }, [steps])

  const set = (s: MelodyState) => {
    st.current = s
    setSnap(s)
  }

  return {
    ...snap,
    step: snap.done ? undefined : steps[snap.index],
    /** back to the first note, octave free again */
    restart: () => set(initial()),
    /** jump to a step, keeping the octave */
    seek: (i: number) => set(initial(Math.max(0, Math.min(steps.length - 1, i)), st.current.offset)),
  }
}
