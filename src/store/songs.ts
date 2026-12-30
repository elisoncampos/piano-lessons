import { useAdmin } from "@/store/account"
import { useMemo } from "react"
import { hiddenMusic } from "@/content/visibility"
import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"
import { guestStorage } from "./guest"

import type { GameMode, Grade } from "@/lib/game/song-game"
import { withFingers } from "@/lib/music/auto-fingering"
import type { Hands, Piece } from "@/lib/music/melody"

export interface SavedSong {
  piece: Piece
  fileName: string
  addedAt: number
}

/** What you last picked for a song. */
export interface SongPractice {
  mode?: GameMode
  hands?: Hands
  /** 1 = as written */
  speed?: number
  metronome?: boolean
}

export interface ScoreRecord {
  score: number
  grade: Grade
  accuracy: number
  maxCombo: number
  at: number
}

/** Records are kept per song, mode, hand and speed: a slow run isn't compared with a full-speed one. */
export const scoreKey = (id: string, mode: GameMode, hands: Hands, speed: number) =>
  `${id}:${mode}:${hands}:${Math.round(speed * 100)}`

const GRADE_ORDER: Grade[] = ["D", "C", "B", "A", "S", "SS"]
export const gradeRank = (g: Grade) => GRADE_ORDER.indexOf(g)

/** The best grade and the best "No ritmo" score a song ever got, whatever the setup. */
export function songBest(scores: Record<string, ScoreRecord>, id: string) {
  let grade: Grade | null = null
  let score: number | null = null
  for (const [k, r] of Object.entries(scores)) {
    if (!k.startsWith(`${id}:`)) continue
    if (!grade || gradeRank(r.grade) > gradeRank(grade)) grade = r.grade
    if (k.startsWith(`${id}:rhythm:`) && (score == null || r.score > score)) score = r.score
  }
  return { grade, score }
}

interface SongsState {
  /** songs imported from MIDI files, newest first */
  songs: SavedSong[]
  /** fewest wrong notes per song id (any hand) */
  best: Record<string, number>
  /** the file a lesson uses for a game song, by slot */
  lessonSongs: Record<string, string>
  practice: Record<string, SongPractice>
  /** best full runs, by scoreKey() */
  scores: Record<string, ScoreRecord>
  /** the song picked last, so the song list opens on it */
  lastSong: string | null
  add: (song: SavedSong) => void
  remove: (id: string) => void
  record: (id: string, errors: number) => void
  link: (slot: string, id: string) => void
  setPractice: (id: string, patch: SongPractice) => void
  /** keeps the run if it beats the record (score, then grade); true when it did */
  saveScore: (key: string, rec: ScoreRecord) => boolean
  setLastSong: (id: string) => void
}

/** Saved state from an older version of the app, brought up to date. */
export function migrateSongs(stored: unknown, version: number) {
  const state = stored as SongsState
  // v2: MIDI imports get fingers; songs imported before that get them now
  if (version < 2) state.songs = (state.songs ?? []).map((song) => ({ ...song, piece: withFingers(song.piece) }))
  return state
}

export const useSongs = create<SongsState>()(
  persist(
    (set, get) => ({
      songs: [],
      best: {},
      lessonSongs: {},
      practice: {},
      scores: {},
      lastSong: null,
      add: (song) => set((s) => ({ songs: [song, ...s.songs.filter((x) => x.piece.id !== song.piece.id)] })),
      remove: (id) =>
        set((s) => ({
          songs: s.songs.filter((x) => x.piece.id !== id),
          lessonSongs: Object.fromEntries(Object.entries(s.lessonSongs).filter(([, v]) => v !== id)),
          practice: Object.fromEntries(Object.entries(s.practice).filter(([k]) => k !== id)),
          scores: Object.fromEntries(Object.entries(s.scores).filter(([k]) => !k.startsWith(`${id}:`))),
        })),
      record: (id, errors) =>
        set((s) => (s.best[id] == null || errors < s.best[id] ? { best: { ...s.best, [id]: errors } } : s)),
      link: (slot, id) => set((s) => ({ lessonSongs: { ...s.lessonSongs, [slot]: id } })),
      setPractice: (id, patch) => set((s) => ({ practice: { ...s.practice, [id]: { ...s.practice[id], ...patch } } })),
      saveScore: (key, rec) => {
        const old = get().scores[key]
        const better = !old || rec.score > old.score || (rec.score === old.score && gradeRank(rec.grade) > gradeRank(old.grade))
        if (!better) return false
        set((s) => ({ scores: { ...s.scores, [key]: rec } }))
        return true
      },
      setLastSong: (id) => set({ lastSong: id }),
    }),
    {
      storage: createJSONStorage(() => guestStorage),
      name: "tonica-songs",
      version: 2,
      migrate: migrateSongs,
    }
  )
)

/** Keep personal files intact when a catalog entry is withdrawn. */
export function useVisibleSongs() {
  const songs = useSongs(s => s.songs)
  const admin = useAdmin()
  return useMemo(() => admin ? songs : songs.filter(({piece, fileName}) =>
    !hiddenMusic(piece.id, piece.title, piece.credit, piece.about, fileName)), [songs,admin])
}

/** The imported file a lesson slot points to, if any. */
export function useLessonSong(slot: string | undefined): SavedSong | undefined {
  return useSongs((s) => {
    const id = slot ? s.lessonSongs[slot] : undefined
    return id ? s.songs.find((x) => x.piece.id === id) : undefined
  })
}
