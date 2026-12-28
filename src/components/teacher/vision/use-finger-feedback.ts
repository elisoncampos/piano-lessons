import { useEffect, useRef, useState } from "react"
import type { MelodyNote } from "@/lib/music/melody"
import { readFinger, sampleDelay, type Sample } from "@/lib/vision/analysis"
import type { NoteEvent } from "@/store/input"
import type { Camera } from "./use-camera"

/** Camera inference is deliberately outside the MIDI scoring path. A slow or
 * uncertain estimate cannot hold up the next chord or change the score. */
export function useFingerFeedback({ calibration, frames }: Camera, from: number) {
  const [samples, setSamples] = useState<Sample[]>([])
  const timers = useRef(new Set<number>())
  useEffect(() => {
    const pending = timers.current
    return () => {
      pending.forEach((id) => window.clearTimeout(id))
      pending.clear()
    }
  }, [calibration])

  function capture(index: number, note: MelodyNote, event: NoteEvent) {
    const { hand, finger } = note
    if (!calibration || !finger || event.source !== "midi") return
    const { midi, time } = event
    const id = window.setTimeout(() => {
      timers.current.delete(id)
      const observed = readFinger(calibration, frames.current, midi, time)
      setSamples((prev) => [...prev, { index: index + from, midi, expected: { hand, finger }, observed }])
    }, sampleDelay)
    timers.current.add(id)
  }
  return { capture, samples }
}
