import { create } from "zustand"

import { synth } from "@/lib/audio/synth"
import { useSettings } from "./settings"

export type InputSource = "midi" | "mouse" | "keyboard"

export interface NoteEvent {
  type: "on" | "off"
  midi: number
  velocity: number
  source: InputSource
  time: number
}

interface InputState {
  /** sorted MIDI notes currently held down (any source) */
  held: number[]
  sustain: boolean
  lastSource: InputSource | null
}

export const useInput = create<InputState>()(() => ({
  held: [],
  sustain: false,
  lastSource: null,
}))

const sources = new Map<number, Set<InputSource>>()
const listeners = new Set<(e: NoteEvent) => void>()

function publish() {
  useInput.setState({
    held: [...sources.keys()].sort((a, b) => a - b),
  })
}

function shouldSound(source: InputSource) {
  const s = useSettings.getState()
  if (!s.sound) return false
  return source === "midi" ? s.midiEcho : true
}

export function noteOn(midi: number, velocity: number, source: InputSource) {
  let set = sources.get(midi)
  const wasHeld = !!set && set.size > 0
  if (!set) {
    set = new Set()
    sources.set(midi, set)
  }
  if (set.has(source)) return
  set.add(source)
  if (wasHeld) return
  if (shouldSound(source)) synth.noteOn(midi, velocity)
  useInput.setState({ lastSource: source })
  publish()
  const e: NoteEvent = { type: "on", midi, velocity, source, time: performance.now() }
  listeners.forEach((l) => l(e))
}

export function noteOff(midi: number, source: InputSource) {
  const set = sources.get(midi)
  if (!set || !set.delete(source)) return
  if (set.size > 0) return
  sources.delete(midi)
  synth.noteOff(midi)
  publish()
  const e: NoteEvent = { type: "off", midi, velocity: 0, source, time: performance.now() }
  listeners.forEach((l) => l(e))
}

export function releaseSource(source: InputSource) {
  for (const [midi, set] of [...sources]) {
    if (set.has(source)) noteOff(midi, source)
  }
}

export function setSustain(on: boolean) {
  synth.setSustain(on)
  useInput.setState({ sustain: on })
}

/** Subscribe to every note on/off event (doesn't drop events that land in the same frame). */
export function onNote(listener: (e: NoteEvent) => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

useSettings.subscribe((s, prev) => {
  if (s.volume !== prev.volume) synth.setVolume(s.volume)
})
synth.setVolume(useSettings.getState().volume)
