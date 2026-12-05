import { describe, expect, it } from "vitest"

import { KOROBEINIKI, ODE } from "@/content/pieces"
import { starRating } from "./difficulty"

describe("star rating", () => {
  it("rates the first tune of every pianist as easy", () => {
    const r = starRating(ODE.notes, "right", ODE.bpm)
    expect(r).toBeGreaterThan(0.8)
    expect(r).toBeLessThan(2)
  })

  it("both hands are harder than one", () => {
    expect(starRating(ODE.notes, "both", ODE.bpm)).toBeGreaterThan(starRating(ODE.notes, "right", ODE.bpm))
  })

  it("a faster, busier song rates higher", () => {
    expect(starRating(KOROBEINIKI.notes, "right", KOROBEINIKI.bpm)).toBeGreaterThan(starRating(ODE.notes, "right", ODE.bpm))
  })

  it("the same song played faster rates higher", () => {
    expect(starRating(ODE.notes, "right", ODE.bpm * 1.5)).toBeGreaterThan(starRating(ODE.notes, "right", ODE.bpm))
  })
})
