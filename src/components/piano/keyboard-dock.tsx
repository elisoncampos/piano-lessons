import { useMemo } from "react"

import { Kbd } from "@/components/ui/kbd"
import { cn } from "@/lib/utils"
import { useHasMidi } from "@/hooks/use-has-midi"
import { midiLabel } from "@/lib/music/notes"
import { useInput } from "@/store/input"
import { useDockBare, useKeyboardView, useKeyboardZoom } from "@/store/keyboard-view"
import { keyboardRange, useSettings } from "@/store/settings"
import { Piano } from "./piano"

const HEIGHTS = { sm: 120, md: 168, lg: 220 } as const

/** The always-visible keyboard at the bottom of the app. */
export function KeyboardDock() {
  const held = useInput((s) => s.held)
  const sustain = useInput((s) => s.sustain)
  const view = useKeyboardView()
  const { keyboardSize, keyLabels, notation, dockHeight, octave } = useSettings()
  const zoom = useKeyboardZoom((s) => s.range)
  const full = keyboardRange(keyboardSize)
  const hasMidi = useHasMidi()
  const bare = useDockBare((s) => s.bare)
  const hidden = useDockBare((s) => s.hidden)
  // with a real keyboard plugged in, mirror it key for key; the zoom is only for mouse / PC keyboard
  const [start, end] = zoom && !hasMidi ? [Math.max(zoom[0], full[0]), Math.min(zoom[1], full[1])] : full

  const heldText = useMemo(
    () => held.map((m) => midiLabel(m, notation)).join("  "),
    [held, notation]
  )

  return (
    // named for the view transition between the song list and a song: it slides in and out
    <div className={cn("bg-zinc-900 [view-transition-name:keyboard-dock] dark:bg-zinc-950", !bare && "border-t", hidden && "hidden")}>
      <div className={cn("flex h-7 items-center gap-3 px-3 text-[11px] text-zinc-400", bare && "hidden")}>
        {sustain && (
          <span className="rounded bg-amber-500/90 px-1.5 py-px font-medium text-amber-950">Pedal</span>
        )}
        <span className="min-w-0 flex-1 truncate font-mono text-zinc-300">{heldText}</span>
        <span className={cn("hidden items-center gap-1", !hasMidi && "md:flex")}>
          Teclado do PC: <Kbd className="h-4 bg-zinc-800 text-zinc-300">A</Kbd>=
          {midiLabel((octave + 1) * 12, notation)}
          <span className="ml-1">oitava</span>
          <Kbd className="h-4 bg-zinc-800 text-zinc-300">Z</Kbd>
          <Kbd className="h-4 bg-zinc-800 text-zinc-300">X</Kbd>
        </span>
      </div>
      <div data-dock-piano className="px-2 pb-2">
        <Piano
          start={start}
          end={end}
          held={held}
          marks={view.marks}
          judgePcs={view.judgePcs}
          judgeMidis={view.judgeMidis}
          heldLabels={view.heldLabels}
          labels={keyLabels}
          notation={notation}
          height={HEIGHTS[dockHeight]}
        />
      </div>
    </div>
  )
}
