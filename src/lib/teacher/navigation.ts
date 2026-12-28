import { CHORD_TYPES, inversionCount } from "@/lib/music/chords"
import { SCALE_TYPES } from "@/lib/music/scales"
import type { Goal } from "./course"

// Keep each lesson link self-contained when reloading, sharing or using Back.
export function studyLink(goal: Goal) {
  const params = new URLSearchParams({ mao: goal.hands })
  if (goal.kind === "song") {
    params.set("m", goal.id)
    return "/musicas?plano&" + params
  }
  params.set("raiz", String(goal.root))
  params.set("tipo", goal.type)
  if (goal.kind === "scale") return "/escalas?plano&" + params
  params.set("inversao", String(goal.inversion))
  return "/acordes?plano&" + params
}
export function goalFromLink(path: string, params: URLSearchParams): Goal | null {
  const hands = params.get("mao")
  if (hands !== "right" && hands !== "left" && hands !== "both") return null
  const id = params.get("m")
  if (path === "/musicas" && id) return { kind: "song", id, hands }
  const root = Number(params.get("raiz"))
  const type = params.get("tipo")
  if (!params.has("raiz") || !Number.isInteger(root) || root < 0 || root > 11 || !type || hands === "both")
    return null
  if (path === "/escalas" && SCALE_TYPES.some((s) => s.id === type))
    return { kind: "scale", root, type, hands }
  const chord = CHORD_TYPES.find((c) => c.id === type)
  const inversion = Number(params.get("inversao"))
  if (
    path === "/acordes" &&
    chord &&
    Number.isInteger(inversion) &&
    inversion >= 0 &&
    inversion < inversionCount(chord)
  )
    return { kind: "chord", root, type, hands, inversion }
  return null
}
