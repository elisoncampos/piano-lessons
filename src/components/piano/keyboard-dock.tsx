import { useMemo } from "react"

import { Kbd } from "@/components/ui/kbd"
import { cn } from "@/lib/utils"
import { useMediaQuery } from "@/hooks/use-media-query"
import { useHasMidi } from "@/hooks/use-has-midi"
import { midiLabel } from "@/lib/music/notes"
import { useInput } from "@/store/input"
import { useDockBare, useKeyboardView, useKeyboardZoom } from "@/store/keyboard-view"
import { keyboardRange, useSettings } from "@/store/settings"
import { TutorToggle } from "./tutor/tutor-toggle"
import { Piano } from "./piano"

const HEIGHTS = { sm: 120, md: 168, lg: 220 } as const

/** The always-visible keyboard at the bottom of the app. */
export function KeyboardDock() {
  const held = useInput((s) => s.held)
  const sustain = useInput((s) => s.sustain)
  const view = useKeyboardView()
  const { keyboardSize, keyLabels, notation, dockHeight, octave, handTutor } = useSettings()
  const zoom = useKeyboardZoom((s) => s.range)
  const full = keyboardRange(keyboardSize)
  const hasMidi = useHasMidi()
  const bare = useDockBare((s) => s.bare)
  const hidden = useDockBare((s) => s.hidden)
  const tutor = useMemo(() => {
    if (!handTutor || hidden || !view.tutor) return undefined
    const { preview, tutor } = view
    if (!preview || !preview.every((m) => tutor.some((n) => n.midi === m))) return tutor
    return tutor.map((n) => preview.includes(n.midi) ? { ...n, state: "down" as const } : n)
  }, [handTutor, hidden, view])
  // Keep the whole hand in view on a wide display, without changing the range of a MIDI keyboard.
  const wide = useMediaQuery("(min-width: 1080px)")
  const extra = tutor && wide ? 12 : 0
  const [start, end] = zoom && !hasMidi
    ? [Math.max(zoom[0] - extra, full[0]), Math.min(zoom[1] + extra, full[1])]
    : full
  const compact = useMediaQuery("(max-height: 800px), (max-width: 640px)")
  const height = tutor ? Math.round(HEIGHTS[dockHeight] * (compact ? 0.68 : 0.9)) : HEIGHTS[dockHeight]
  const heldText = useMemo(
    () => held.map((m) => midiLabel(m, notation)).join("  "),
    [held, notation]
  )

  return (
    // named for the view transition between the song list and a song: it slides in and out
    <div className={cn("bg-zinc-900 [view-transition-name:keyboard-dock] dark:bg-zinc-950", !bare && "border-t", hidden && "hidden")}>
      <div className={cn("flex h-7 items-center gap-3 px-3 text-[11px] text-zinc-400", bare && "hidden")}>
        {view.tutor && <TutorToggle />}
        {handTutor && view.tutor?.some((n) => n.hand === "left") && <span className="text-orange-300">Mão esquerda</span>}
        {handTutor && view.tutor?.some((n) => n.hand === "right") && <span className="text-sky-300">Mão direita</span>}
        {sustain && (
          <span className="rounded bg-amber-500/90 px-1.5 py-px font-medium text-amber-950">Pedal</span>
        )}
        <span className="min-w-0 flex-1 truncate font-mono text-zinc-300">{heldText}</span>
        <span className={cn("hidden items-center gap-1", !hasMidi && !view.hideLabels && "md:flex")}>
          Teclado do PC: <Kbd className="h-4 bg-zinc-800 text-zinc-300">A</Kbd>=
          {midiLabel((octave + 1) * 12, notation)}
          <span className="ml-1">oitava</span>
          <Kbd className="h-4 bg-zinc-800 text-zinc-300">Z</Kbd>
          <Kbd className="h-4 bg-zinc-800 text-zinc-300">X</Kbd>
        </span>
      </div>
      <div data-dock-piano className={cn("px-2", !tutor && "pb-2")}>
        <Piano
          start={start}
          end={end}
          held={held}
          marks={view.marks}
          tutor={tutor}
          judgePcs={view.judgePcs}
          judgeMidis={view.judgeMidis}
          heldLabels={view.heldLabels}
          labels={view.hideLabels ? "none" : keyLabels}
          notation={notation}
          height={height}
        />
      </div>
    </div>
  )
}
