import { useEffect, useMemo, useRef, useState } from "react"

import { isChordMatch } from "@/lib/music/detect"
import { mod12 } from "@/lib/music/notes"
import { onNote, useInput } from "@/store/input"

export type ChordJudgeStatus = "idle" | "partial" | "wrong" | "inversion" | "correct"

interface ChordJudgeOptions {
  /** target pitch classes; null disables judging */
  target: number[] | null
  /** require this pitch class in the bass */
  bassPc?: number | null
  onSuccess?: () => void
  /** called when the player released every key without hitting the target */
  onMiss?: (played: number[]) => void
}

/**
 * Judges the held notes against a chord target. Success fires as soon as the
 * exact set is held; a miss fires on release, if the player held at least as
 * many notes as the target without matching it.
 */
export function useChordJudge({ target, bassPc = null, onSuccess, onMiss }: ChordJudgeOptions) {
  const held = useInput((s) => s.held)
  const key = target ? `${[...target].sort().join(",")}|${bassPc ?? ""}` : ""

  const cb = useRef({ onSuccess, onMiss })
  useEffect(() => {
    cb.current = { onSuccess, onMiss }
  })

  const gesture = useRef({ peak: [] as number[], succeeded: false, needsRelease: false })

  useEffect(() => {
    gesture.current = {
      peak: [],
      succeeded: false,
      needsRelease: useInput.getState().held.length > 0,
    }
  }, [key])

  useEffect(() => {
    if (!target) return
    const g = gesture.current
    if (held.length === 0) {
      const distinct = new Set(g.peak.map(mod12)).size
      if (!g.needsRelease && !g.succeeded && g.peak.length && distinct >= target.length) {
        cb.current.onMiss?.(g.peak)
      }
      g.peak = []
      g.needsRelease = false
      return
    }
    if (g.needsRelease) return
    if (new Set(held.map(mod12)).size >= new Set(g.peak.map(mod12)).size) g.peak = held
    if (!g.succeeded && isChordMatch(held, target, bassPc)) {
      g.succeeded = true
      cb.current.onSuccess?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [held, key])

  return useMemo(() => {
    if (!target || held.length === 0)
      return { status: "idle" as ChordJudgeStatus, missing: target ?? [], extra: [] as number[] }
    const t = new Set(target.map(mod12))
    const p = new Set(held.map(mod12))
    const missing = [...t].filter((x) => !p.has(x))
    const extra = [...p].filter((x) => !t.has(x))
    let status: ChordJudgeStatus
    if (extra.length) status = "wrong"
    else if (missing.length) status = "partial"
    else if (isChordMatch(held, target, bassPc)) status = "correct"
    else status = "inversion"
    return { status, missing, extra }
  }, [held, target, bassPc])
}

interface SequenceJudgeOptions {
  rootPc: number
  /** semitone offsets from the root; the run may start on any of them */
  run: number[]
  enabled: boolean
  /** change it to restart the run */
  resetKey: string
  onComplete?: (errors: number) => void
}

interface SequenceState {
  anchor: number | null
  index: number
  errors: number
  done: boolean
  wrongMidi: number | null
  wrongAt: number
  /** when each note of the run was hit (performance.now), for evenness */
  times: number[]
}

const initialSeq = (): SequenceState => ({
  anchor: null,
  index: 0,
  errors: 0,
  done: false,
  wrongMidi: null,
  wrongAt: 0,
  times: [],
})

/** Follows a melodic run (scale) note by note. Its first note, played in any octave, anchors it. */
export function useSequenceJudge({ rootPc, run, enabled, resetKey, onComplete }: SequenceJudgeOptions) {
  const st = useRef<SequenceState>(initialSeq())
  const [snap, setSnap] = useState<SequenceState>(initialSeq)
  const done = useRef(onComplete)
  useEffect(() => {
    done.current = onComplete
  })

  useEffect(() => {
    st.current = initialSeq()
    setSnap(st.current)
  }, [resetKey])

  useEffect(() => {
    if (!enabled) return
    return onNote((e) => {
      if (e.type !== "on") return
      const s = st.current
      if (s.done) return
      if (s.anchor == null) {
        if (mod12(e.midi) === mod12(rootPc + run[0])) {
          s.anchor = e.midi - run[0]
          s.index = 1
          s.times = [performance.now()]
        } else {
          s.errors++
          s.wrongMidi = e.midi
          s.wrongAt = performance.now()
        }
      } else {
        const expected = s.anchor + run[s.index]
        if (e.midi === expected) {
          s.index++
          s.times = [...s.times, performance.now()]
          if (s.index >= run.length) {
            s.done = true
            done.current?.(s.errors)
          }
        } else {
          s.errors++
          s.wrongMidi = e.midi
          s.wrongAt = performance.now()
        }
      }
      st.current = { ...s }
      setSnap(st.current)
    })
  }, [enabled, rootPc, run])

  const expectedMidi =
    snap.anchor != null && !snap.done ? snap.anchor + run[snap.index] : null
  const playedMidis =
    snap.anchor != null ? run.slice(0, snap.index).map((o) => snap.anchor! + o) : []

  return {
    ...snap,
    expectedMidi,
    playedMidis,
    restart: () => {
      st.current = initialSeq()
      setSnap(st.current)
    },
  }
}
