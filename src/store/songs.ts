import { create } from "zustand"
import { persist } from "zustand/middleware"

import type { Piece } from "@/lib/music/melody"

export interface SavedSong {
  piece: Piece
  fileName: string
  addedAt: number
}

interface SongsState {
  /** songs imported from MIDI files, newest first */
  songs: SavedSong[]
  /** fewest wrong notes per song id (any hand) */
  best: Record<string, number>
  /** the file a lesson uses for a game song, by slot ("saria" → song id) */
  lessonSongs: Record<string, string>
  add: (song: SavedSong) => void
  remove: (id: string) => void
  record: (id: string, errors: number) => void
  link: (slot: string, id: string) => void
}

export const useSongs = create<SongsState>()(
  persist(
    (set) => ({
      songs: [],
      best: {},
      lessonSongs: {},
      add: (song) => set((s) => ({ songs: [song, ...s.songs.filter((x) => x.piece.id !== song.piece.id)] })),
      remove: (id) =>
        set((s) => ({
          songs: s.songs.filter((x) => x.piece.id !== id),
          lessonSongs: Object.fromEntries(Object.entries(s.lessonSongs).filter(([, v]) => v !== id)),
        })),
      record: (id, errors) =>
        set((s) => (s.best[id] == null || errors < s.best[id] ? { best: { ...s.best, [id]: errors } } : s)),
      link: (slot, id) => set((s) => ({ lessonSongs: { ...s.lessonSongs, [slot]: id } })),
    }),
    { name: "tonica-songs", version: 1 }
  )
)

/** The imported file a lesson slot points to, if any. */
export function useLessonSong(slot: string | undefined): SavedSong | undefined {
  return useSongs((s) => {
    const id = slot ? s.lessonSongs[slot] : undefined
    return id ? s.songs.find((x) => x.piece.id === id) : undefined
  })
}
