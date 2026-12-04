import { create } from "zustand"

import { noteOff, noteOn, releaseSource, setSustain } from "@/store/input"
import { useSettings } from "@/store/settings"

export type MidiStatus = "idle" | "requesting" | "ready" | "denied" | "unsupported"

export interface MidiDevice {
  id: string
  name: string
  manufacturer: string
  connected: boolean
}

interface MidiState {
  status: MidiStatus
  error: string | null
  inputs: MidiDevice[]
  /** last time a MIDI message arrived (for the activity light) */
  lastActivity: number
}

export const useMidi = create<MidiState>()(() => ({
  status: "idle",
  error: null,
  inputs: [],
  lastActivity: 0,
}))

let access: MIDIAccess | null = null

export const midiSupported = () =>
  typeof navigator !== "undefined" && "requestMIDIAccess" in navigator

function handleMessage(inputId: string) {
  return (e: MIDIMessageEvent) => {
    const sel = useSettings.getState().midiInput
    if (sel !== "all" && sel !== inputId) return
    const data = e.data
    if (!data || data.length < 2) return
    const cmd = data[0] & 0xf0
    const d1 = data[1]
    const d2 = data[2] ?? 0
    if (cmd === 0x90 && d2 > 0) {
      noteOn(d1, d2 / 127, "midi")
    } else if (cmd === 0x80 || (cmd === 0x90 && d2 === 0)) {
      noteOff(d1, "midi")
    } else if (cmd === 0xb0) {
      if (d1 === 64) setSustain(d2 >= 64)
      else if (d1 === 120 || d1 === 123) releaseSource("midi")
    } else {
      return
    }
    useMidi.setState({ lastActivity: performance.now() })
  }
}

function refreshInputs() {
  if (!access) return
  const inputs: MidiDevice[] = []
  access.inputs.forEach((input) => {
    input.onmidimessage = handleMessage(input.id)
    inputs.push({
      id: input.id,
      name: input.name || "Dispositivo MIDI",
      manufacturer: input.manufacturer || "",
      connected: input.state === "connected",
    })
  })
  const before = useMidi.getState().inputs.filter((i) => i.connected).length
  const after = inputs.filter((i) => i.connected).length
  if (after < before) releaseSource("midi")
  useMidi.setState({ inputs })
}

export async function connectMidi() {
  if (!midiSupported()) {
    useMidi.setState({ status: "unsupported" })
    return
  }
  if (access) {
    refreshInputs()
    return
  }
  useMidi.setState({ status: "requesting", error: null })
  try {
    access = await navigator.requestMIDIAccess({ sysex: false })
    access.onstatechange = () => refreshInputs()
    refreshInputs()
    useMidi.setState({ status: "ready" })
  } catch (err) {
    useMidi.setState({
      status: "denied",
      error: err instanceof Error ? err.message : String(err),
    })
  }
}
