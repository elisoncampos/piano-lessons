import { describe, expect, it } from "vitest"

import { migrateSongs, type SavedSong } from "./songs"

describe("migrateSongs", () => {
  it("adds fingers to songs imported before v2 and keeps everything else", () => {
    const song: SavedSong = {
      fileName: "x.mid",
      addedAt: 1,
      piece: {
        id: "x",
        title: "X",
        bpm: 100,
        meter: 4,
        notes: [60, 62, 64].map((midi, i) => ({
          at: i,
          dur: 1,
          midi,
          hand: "right" as const,
        })),
      },
    }
    const out = migrateSongs(
      { songs: [song], best: { x: 2 }, lessonSongs: { example: "x" } },
      1
    )
    expect(out.songs[0].piece.notes.map((n) => n.finger)).toEqual([1, 2, 3])
    expect(out.songs[0].fileName).toBe("x.mid")
    expect(out.best).toEqual({ x: 2 })
    expect(out.lessonSongs).toEqual({ example: "x" })
  })

  it("leaves current state alone", () => {
    const state = { songs: [] }
    expect(migrateSongs(state, 2)).toBe(state)
  })
})
