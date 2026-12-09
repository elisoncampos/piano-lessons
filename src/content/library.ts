import { useEffect, useSyncExternalStore } from "react"

import { songStars } from "@/lib/game/difficulty"
import {
  guessRoles,
  parseMidi,
  pieceFromMidi,
  type MidiData,
} from "@/lib/midi/smf"
import type { Piece } from "@/lib/music/melody"

/**
 * Game songs that come with the app: MIDI files in `midi/<collection>/` at the project
 * root. Each file becomes a song in the list, with the hands guessed and one note at a
 * time per hand, like a file imported with the defaults.
 *
 * File names say what the song is: "Song of Storms - G-Han [NinSheetMusic].mid" is the
 * song, who arranged it and where it came from. The folder "Zelda - Ocarina of Time"
 * shows as "Zelda: Ocarina of Time".
 *
 * The files are served on their own and fetched the first time a screen asks for them,
 * so the rest of the app doesn't wait for half a megabyte of songs.
 */
const FILES = import.meta.glob<string>("/midi/*/*.{mid,midi}", {
  query: "?url",
  import: "default",
  eager: true,
})

export interface LibrarySong {
  piece: Piece
  collection: string
  fileName: string
  stars: number
  /** the file as read, for a lesson that wants to line it up itself */
  data: MidiData
}

let songs: LibrarySong[] | null = null
let loading: Promise<LibrarySong[]> | null = null
const listeners = new Set<() => void>()

/** Fetches and reads every file once; later calls get the same songs. */
export function loadLibrary(): Promise<LibrarySong[]> {
  loading ??= Promise.all(
    Object.entries(FILES).map(([path, url]) => read(path, url))
  ).then((list) => {
    // two files with the same title in a folder: the second gets "-2"
    const ids = new Set<string>()
    songs = list
      .filter((s): s is LibrarySong => s != null)
      .map((s) => {
        let id = s.piece.id
        for (let n = 2; ids.has(id); n++) id = `${s.piece.id}-${n}`
        ids.add(id)
        return { ...s, piece: { ...s.piece, id } }
      })
      .sort(
        (a, b) =>
          a.collection.localeCompare(b.collection) ||
          a.stars - b.stars ||
          a.piece.title.localeCompare(b.piece.title)
      )
    listeners.forEach((l) => l())
    return songs
  })
  return loading
}

/** The songs, grouped by collection and easiest first; null while they load. */
export function useLibrary(): LibrarySong[] | null {
  const value = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => songs
  )
  useEffect(() => {
    void loadLibrary()
  }, [])
  return value
}

/** The song a lesson asks for, found by its title ("Saria's Song"). */
export function songTitled(list: LibrarySong[] | null, title: string) {
  return list?.find((s) => slug(s.piece.title) === slug(title))
}

async function read(path: string, url: string): Promise<LibrarySong | null> {
  const [folder, fileName] = path.split("/").slice(-2)
  const { title, credit } = describeFile(fileName)
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = parseMidi(await res.arrayBuffer())
    const id = `${slug(folder)}-${slug(title)}`
    const piece = {
      ...pieceFromMidi(data, guessRoles(data), { id, title, simplify: true }),
      credit,
    }
    if (!piece.notes.length) return null
    const collection = folder.replace(/ - /g, ": ")
    return { piece, collection, fileName, stars: songStars(piece), data }
  } catch (e) {
    console.warn(
      `midi/${folder}/${fileName}: não consegui ler esse arquivo.`,
      e
    )
    return null
  }
}

/** "Riddle of Doom (Trailer) - Erich [NinSheetMusic] (notes).mid" → the title, and who arranged it where. */
export function describeFile(fileName: string): {
  title: string
  credit?: string
} {
  const base = fileName.replace(/\.midi?$/i, "")
  const m = base.match(/^(.+?)(?: - (.+?))?(?: \[(.+?)\])?(?: \(.+\))?$/)
  const title = (m?.[1] ?? base).replace(/_+/g, " ").trim()
  const arranger =
    m?.[2] && !/não identificado|desconhecido|unknown/i.test(m[2])
      ? m[2]
      : undefined
  const credit = [arranger && `Arranjo de ${arranger}`, m?.[3]]
    .filter(Boolean)
    .join(" · ")
  return { title, credit: credit || undefined }
}

const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}|['’]/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
