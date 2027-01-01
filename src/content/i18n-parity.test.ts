import { describe, expect, it } from "vitest"

import { FOUNDATIONS_EN, LESSONS_EN, PARTS_EN, PIECES_EN } from "./en/copy"
import { foundations, readings } from "./foundations"
import { LESSONS, PARTS } from "./lessons"
import * as pieces from "./pieces"
import { foundationsFor, lessonsFor, partsFor } from "./catalog"

const PT_LEAK =
  /\b(mão|teclas?|polegar|mindinho|acorde|escala|partitura|começar|direita|esquerda|dedo|notas?|compasso|sustenido|bemol|aprender|música)\b/i

describe("EN content parity", () => {
  it("keeps part, lesson, foundation, and piece ids aligned", () => {
    expect(Object.keys(PARTS_EN).sort()).toEqual(PARTS.map((p) => p.id).sort())
    expect(Object.keys(LESSONS_EN).sort()).toEqual(LESSONS.map((l) => l.id).sort())
    const foundationIds = [...foundations, ...readings].map((f) => f.id).sort()
    expect(Object.keys(FOUNDATIONS_EN).sort()).toEqual(foundationIds)
    for (const lesson of LESSONS) {
      expect(LESSONS_EN[lesson.id].steps.length, lesson.id).toBe(lesson.steps.length)
      expect(LESSONS_EN[lesson.id].title.trim().length, lesson.id).toBeGreaterThan(0)
      for (const step of LESSONS_EN[lesson.id].steps) {
        expect(step.title.trim().length).toBeGreaterThan(0)
      }
    }
  })

  it("localizes catalogs without changing structure", () => {
    const enLessons = lessonsFor("en")
    expect(enLessons.map((l) => l.id)).toEqual(LESSONS.map((l) => l.id))
    expect(enLessons.map((l) => l.steps.length)).toEqual(LESSONS.map((l) => l.steps.length))
    expect(partsFor("en").map((p) => p.id)).toEqual(PARTS.map((p) => p.id))
    expect(foundationsFor("pt-BR").map((f) => f.id)).toEqual(
      foundationsFor("en").map((f) => f.id)
    )
  })

  it("avoids empty EN strings and common PT leakage in EN overlays", () => {
    const strings: { path: string; value: string }[] = []
    const walk = (node: unknown, path: string) => {
      if (typeof node === "string") strings.push({ path, value: node })
      else if (Array.isArray(node)) node.forEach((item, i) => walk(item, path + "[" + i + "]"))
      else if (node && typeof node === "object") {
        for (const [key, value] of Object.entries(node)) walk(value, path + "." + key)
      }
    }
    walk(PARTS_EN, "parts")
    walk(LESSONS_EN, "lessons")
    walk(FOUNDATIONS_EN, "foundations")
    walk(PIECES_EN, "pieces")
    for (const { path, value } of strings) {
      expect(value.trim().length, path).toBeGreaterThan(0)
      expect(value, path).not.toMatch(PT_LEAK)
    }
    // Piece musical objects stay available for both locales.
    const pieceIds = Object.values(pieces).flatMap((entry) => {
      if (entry && typeof entry === "object" && "id" in entry && typeof (entry as { id: unknown }).id === "string") {
        return [(entry as { id: string }).id]
      }
      return []
    })
    for (const id of pieceIds) expect(PIECES_EN[id], id).toBeTruthy()
  })
})
