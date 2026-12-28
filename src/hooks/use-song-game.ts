import { useEffect, useMemo, useState, useSyncExternalStore } from "react"

import { synth } from "@/lib/audio/synth"
import { SongGame, type GameAudio, type GameMode, type GameResult, type LitTone } from "@/lib/game/song-game"
import type { Hands, MelodyNote } from "@/lib/music/melody"
import { formatNote, mod12, neutralSpelling } from "@/lib/music/notes"
import { onNote } from "@/store/input"
import { useKeyboardDisplay, type Marks, type MarkTone } from "@/store/keyboard-view"
import { useSettings } from "@/store/settings"

const synthAudio: GameAudio = {
  now: () => synth.now(),
  latency: () => synth.latency(),
  schedule: (notes, start) => synth.schedule(notes, start),
  click: (at, accent) => synth.click(at, accent),
  stopScheduled: () => synth.stopScheduled(),
}

const TONE: Record<LitTone, MarkTone> = { next: "next", target: "target", done: "done", scale: "scale" }

interface Options {
  notes: MelodyNote[]
  hands: Hands
  mode: GameMode
  bpm: number
  meter: number
  speed: number
  metronome: boolean
  onFinish?: (r: GameResult, game: SongGame) => void
}

/**
 * One run of the falling-notes game. Remount (change the key) for another
 * hand or mode; speed and metronome can change on the fly.
 * The clock is ticked by <NoteHighway>, which must be on screen.
 */
export function useSongGame({ notes, hands, mode, bpm, meter, speed, metronome, onFinish }: Options) {
  const [game] = useState(() => new SongGame({ notes, hands, mode, bpm, meter, speed, metronome, audio: synthAudio }))
  const snap = useSyncExternalStore(game.subscribe, game.getSnapshot)
  const notation = useSettings((s) => s.notation)

  useEffect(() => game.setSpeed(speed), [game, speed])
  useEffect(() => game.setMetronome(metronome), [game, metronome])

  useEffect(() => onNote((e) => e.type === "on" && game.press(e.midi, e.time)), [game])

  useEffect(() => {
    if (!onFinish) return
    return game.onFinish((r) => onFinish(r, game))
  }, [game, onFinish])

  // a hidden tab doesn't get frames: stop instead of letting the song run away
  useEffect(() => {
    const hide = () => document.hidden && game.pause()
    document.addEventListener("visibilitychange", hide)
    return () => {
      document.removeEventListener("visibilitychange", hide)
      game.pause()
    }
  }, [game])

  const view = useMemo(() => {
    const marks: Marks = {}
    for (const l of snap.lit)
      marks[l.midi] = {
        tone: TONE[l.tone],
        label: l.mine ? formatNote(neutralSpelling(mod12(l.midi)), notation) : undefined,
        finger: l.tone === "done" ? undefined : l.finger,
      }
    const judge = game.keyJudge()
    return { marks, tutor: game.tutorNotes(), judgePcs: judge ? judge.pcs : null, judgeMidis: judge?.midis ?? null }
    // the judge follows the snapshot: status, step, octave and lit keys
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, snap.lit, snap.status, snap.stepIndex, snap.offset, notation])
  useKeyboardDisplay(view)

  return { game, snap }
}
