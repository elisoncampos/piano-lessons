import { useEffect, useState } from "react"
import { useAdmin } from "@/store/account"
import { toast } from "sonner"

import { songStars } from "@/lib/game/difficulty"
import { guessRoles, parseMidi, pieceFromMidi, type MidiData } from "@/lib/midi/smf"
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

let loading: Promise<LibrarySong[]> | undefined

export function loadLibrary() {
  return (loading ??= Promise.all(
    Object.entries(FILES).map(async ([path, url]) => {
      try {
        const res = await fetch(url)
        if (!res.ok) throw new Error("HTTP " + res.status)
        return read(path, await res.arrayBuffer())
      } catch {
        return null
      }
    })
  ).then((list) => sorted(list)))
}

function sorted(list: (LibrarySong | null)[]) {
  const ids = new Set<string>()
  return list
    .filter((s): s is LibrarySong => s != null)
    .map((s) => {
      let id = s.piece.id
      for (let n = 2; ids.has(id); n++) id = s.piece.id + "-" + n
      ids.add(id)
      return { ...s, piece: { ...s.piece, id } }
    })
    .sort(
      (a, b) =>
        a.collection.localeCompare(b.collection) ||
        a.stars - b.stars ||
        a.piece.title.localeCompare(b.piece.title)
    )
}

async function withPrivateSongs(list: LibrarySong[], signal: AbortSignal) {
  const res = await fetch("/api/library", { cache: "no-store", signal })
  if (!res.ok) throw new Error("HTTP " + res.status)
  const files: { path: string; data: string }[] = await res.json()
  return sorted([
    ...list,
    ...files.map(({ path, data }) => read(path, Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer)),
  ])
}

export function useLibrary(): LibrarySong[] | null {
  const admin = useAdmin()
  const [result, setResult] = useState<{ admin: boolean; list: LibrarySong[] }>()
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    void loadLibrary().then(async (publicSongs) => {
      if (signal.aborted) return
      let list = publicSongs
      if (admin) {
        try {
          list = await withPrivateSongs(publicSongs, signal)
        } catch {
          if (!signal.aborted) toast.error("Não foi possível carregar o repertório de administrador.")
        }
      }
      if (!signal.aborted) setResult({ admin, list })
    })
    return () => controller.abort()
  }, [admin])
  return result?.admin === admin ? result.list : null
}

/** The song a lesson asks for, found by its title. */
export function songTitled(list: LibrarySong[] | null, title: string) {
  return list?.find((s) => slug(s.piece.title) === slug(title))
}

function read(path: string, buffer: ArrayBuffer): LibrarySong | null {
  const [folder, fileName] = path.split("/").slice(-2)
  const { title, credit } = describeFile(fileName)
  try {
    const data = parseMidi(buffer)
    const id = `${slug(folder)}-${slug(title)}`
    const piece = {
      ...pieceFromMidi(data, guessRoles(data), { id, title, simplify: true }),
      credit,
    }
    if (!piece.notes.length) return null
    const collection = folder.replace(/ - /g, ": ")
    return { piece, collection, fileName, stars: songStars(piece), data }
  } catch (e) {
    console.warn(`midi/${folder}/${fileName}: não consegui ler esse arquivo.`, e)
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
  const arranger = m?.[2] && !/não identificado|desconhecido|unknown/i.test(m[2]) ? m[2] : undefined
  const credit = [arranger && `Arranjo de ${arranger}`, m?.[3]].filter(Boolean).join(" · ")
  return { title, credit: credit || undefined }
}

const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}|['’]/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
