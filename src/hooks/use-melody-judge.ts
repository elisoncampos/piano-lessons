import { useEffect, useRef, useState } from "react"

import type { MelodyStep } from "@/lib/music/melody"
import { mod12 } from "@/lib/music/notes"
import { onNote } from "@/store/input"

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
  /** called when the learner finishes step i (before moving to i + 1) */
  onStep?: (i: number, offset: number) => void
  onComplete?: (errors: number) => void
}

/**
 * "Wait mode": the melody only moves on when every note of the current step
 * was pressed. The first note can be played in any octave; the rest follows it.
 * Remount (change the key) to start over with other steps.
 */
export function useMelodyJudge(steps: MelodyStep[], { onStep, onComplete }: Options = {}) {
  const st = useRef<MelodyState>(initial())
  const [snap, setSnap] = useState<MelodyState>(initial)
  const cb = useRef({ onStep, onComplete })
  useEffect(() => {
    cb.current = { onStep, onComplete }
  })

  useEffect(() => {
    return onNote((e) => {
      if (e.type !== "on") return
      const s = { ...st.current }
      const step = steps[s.index]
      if (s.done || !step) return
      const expected = step.notes.map((n) => n.midi)
      if (s.offset == null) {
        const match = expected.find((m) => mod12(m) === mod12(e.midi))
        if (match != null) s.offset = e.midi - match
      }
      const target = s.offset == null ? null : e.midi - s.offset
      if (target != null && expected.includes(target)) {
        if (!s.got.includes(target)) s.got = [...s.got, target]
        s.wrong = null
        if (s.got.length >= expected.length) {
          const finished = s.index
          s.index++
          s.got = []
          if (s.index >= steps.length) s.done = true
          st.current = s
          setSnap(s)
          cb.current.onStep?.(finished, s.offset ?? 0)
          if (s.done) cb.current.onComplete?.(s.errors)
          return
        }
      } else {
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
