import { describe, expect, it } from "vitest"
import { files } from "virtual:published-midi"
import { catalog } from "../../midi/catalog"
import { LESSONS, LESSON_BY_ID, PARTS } from "./lessons"
import { SLOTS, SONGS } from "./pieces"
import { hiddenMusic } from "./visibility"
import { coursePath } from "@/lib/teacher/path"

describe("publicação do repertório", () => {
  it("aplica a flag à coleção ou a um único arquivo antes de gerar URLs", () => {
    const paths = ["A/a.mid", "A/b.mid", "B/c.midi", "AB/d.mid"]
    const rules = {
      A: { published: false },
      "A/a.mid": { published: true },
      "B/c.midi": { published: false },
    }
    expect(catalog(paths, rules).visible).toEqual(["AB/d.mid"])
    expect(catalog(paths, { "A/b.mid": { published: false } }).visible).toEqual([
      paths[0],
      paths[2],
      paths[3],
    ])
  })

  it("remove a coleção e as referências em aulas, peças e metas", () => {
    expect(JSON.stringify([files, SONGS, PARTS, LESSONS, SLOTS])).not.toMatch(
      /zelda|ocarina|saria|hyrule|lost woods|song of storms/i
    )
    expect(LESSON_BY_ID.saria).toBeUndefined()
    expect(coursePath({}, { saria: { step: 1, at: 999 } }).resume).toBeUndefined()
    for (const song of SONGS) expect(LESSON_BY_ID[song.lesson]).toBeDefined()
  })

  it("reconhece rótulos antigos sem ocultar as peças originais", () => {
    for (const label of [
      "Saria’s Song",
      "Zelda's Lullaby",
      "Lost Woods",
      "Song_of_Storms.mid",
      "zelda-ocarina-of-time-gerudo-valley",
    ]) {
      expect(hiddenMusic(label), label).toBe(true)
    }
    for (const { piece } of SONGS) expect(hiddenMusic(piece.title)).toBe(false)
  })
})
