import { useMidi } from "@/lib/midi/midi"

/** True when MIDI access is granted and at least one keyboard is plugged in. */
export function useHasMidi() {
  return useMidi((s) => s.status === "ready" && s.inputs.some((i) => i.connected))
}
