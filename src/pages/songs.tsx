import { track } from "@/lib/analytics"
import { useAdmin } from "@/store/account"
import { useCallback, useState } from "react"
import { Link, useLocation, useNavigate, useParams } from "react-router"

import { GameStage } from "@/components/game/game-stage"
import { viewTransitionTo } from "@/lib/motion"
import { SongSelect } from "@/components/songs/song-select"
import { Button } from "@/components/ui/button"
import { useLibrary } from "@/content/library"
import { songsFor } from "@/content/pieces"
import { useSongPractice } from "@/hooks/use-song-practice"
import { focusRangeFor, type Piece } from "@/lib/music/melody"
import { useFocusKeyboard } from "@/store/keyboard-view"
import { useVisibleSongs } from "@/store/songs"

/** The song list: pick a song and how to play it. */
export function SongsPage() {
  return <SongSelect />
}

/** One song, the whole screen for it. */
export function SongPage() {
  const { id = "" } = useParams()
  const saved = useVisibleSongs().find((x) => x.piece.id === id)
  const admin = useAdmin()
  const SONGS = songsFor(admin)
  const library = useLibrary()
  const piece =
    SONGS.find((x) => x.piece.id === id)?.piece ?? library?.find((x) => x.piece.id === id)?.piece ?? saved?.piece
  if (!piece) {
    // it may be a song from the midi/ folder, still on its way
    if (!library) return null
    return (
      <div className="page-enter mx-auto flex max-w-xl flex-col items-start gap-4 px-6 py-16">
        <h1 className="text-3xl font-semibold">Não achei essa música.</h1>
        <Button size="xl" nativeButton={false} render={<Link to="/musicas" />}>
          Ver as músicas
        </Button>
      </div>
    )
  }
  return <SongPlay key={piece.id} piece={piece} />
}

function SongPlay({ piece }: { piece: Piece }) {
  const { notes, hands, mode, speed, metronome, set } = useSongPractice(piece)
  const navigate = useNavigate()
  const location = useLocation()
  // straight in after "Jogar"; opened from a link or a reload, it waits for the play button (and a click for audio)
  const [autostart, setAutostart] = useState(() => Boolean((location.state as { autostart?: boolean } | null)?.autostart))
  // Only this visit to this piece. Keep the overlay across a restart or a mode change.
  const [sheet, setSheet] = useState(false)
  const toggleSheet = useCallback(() => {
    track({ name: "sheet_toggle", action: sheet ? "hide" : "show" })
    setSheet(!sheet)
  }, [sheet])
  const [lo, hi] = focusRangeFor(notes)
  useFocusKeyboard(lo, hi)

  return (
    <div className="flex h-full min-h-[22rem] flex-col">
      <GameStage
        key={`${hands}-${mode}`}
        piece={piece}
        sheet={sheet}
        onToggleSheet={toggleSheet}
        notes={notes}
        hands={hands}
        mode={mode}
        speed={speed}
        metronome={metronome}
        autostart={autostart}
        onMode={(m) => {
          setAutostart(true)
          set({ mode: m })
        }}
        onSpeed={(s) => set({ speed: s })}
        onExit={() => navigate(`/musicas?m=${piece.id}`, { viewTransition: viewTransitionTo("back") })}
      />
    </div>
  )
}
