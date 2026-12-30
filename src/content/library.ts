import { useEffect, useSyncExternalStore } from "react"

import { songStars } from "@/lib/game/difficulty"
import {
  guessRoles,
  parseMidi,
  pieceFromMidi,
  type MidiData,
} from "@/lib/midi/smf"
import type { Piece } from "@/lib/music/melody"

import { files as FILES } from "virtual:published-midi"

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

/** The song a lesson asks for, found by its title. */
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
