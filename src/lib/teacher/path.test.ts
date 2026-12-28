import { describe, expect, it } from "vitest"
import { checkpoint, foundations, placement, readings } from "@/content/foundations"
import { LESSONS } from "@/content/lessons"
import { buildCourse, clip, goalKey } from "./course"
import { afterDays, emptyProfile, type History } from "./plan"
import { studyLink, goalFromLink } from "./navigation"
import { coursePath, foundationGoal, lessonTask, nextReview, placementResult, resumeStep } from "./path"

const start = new Date(2026, 11, 15, 12).getTime()
const clean = { assisted: false, errors: 0 }
describe("guided learning path", () => {
  it.each([...foundations, ...readings])(
    "offers playable, bounded tasks and a recall exercise for $id",
    (unit) => {
      const course = buildCourse(foundationGoal(unit), unit.music, [48, 72], "letter", "br")!
      expect(LESSONS.find((l) => l.id === unit.id)?.steps).toHaveLength(unit.steps.length)
      expect(checkpoint(unit)).toBeGreaterThan(0)
      expect(unit.answers[unit.correct]).toBeTruthy()
      for (const round of unit.steps) {
        const task = lessonTask(round)
        expect(task.lesson).toBe(true)
        expect(task.level).toBe(round.check ? 5 : 1)
        expect(task.from).toBeGreaterThanOrEqual(0)
        expect(task.from).toBeLessThan(task.to)
        expect(task.to).toBeLessThanOrEqual(course.steps.length)
        expect(clip(course, task)[0].at).toBe(0)
      }
      for (const i of course.steps.keys()) {
        expect(unit.steps.some(({ from, to }) => from <= i && i < to)).toBe(true)
      }
    }
  )
  it("keeps the first melody right-handed and introduces two staves in the final reading lesson", () => {
    expect(foundations.map((unit) => foundationGoal(unit).hands)).toEqual(Array(5).fill("right"))
    expect(readings.map((unit) => foundationGoal(unit).hands)).toEqual(["right", "right", "left", "both"])
  })
  it("stops at the first missed or assisted challenge, and does not mark skipped lessons done", () => {
    expect(placementResult(0, { ...clean, errors: 1 })).toMatchObject({
      finished: true,
      passed: false,
      recommended: foundations[0],
    })
    expect(placementResult(1, { ...clean, assisted: true }).recommended).toBe(placement[1])
    expect(placementResult(1, clean).finished).toBe(false)
    const { finished, recommended } = placementResult(2, clean)
    expect(finished).toBe(true)
    const done = {}
    const path = coursePath(done, { postura: { step: 0, at: start, guided: true } }, recommended.id)
    expect(path.next?.id).toBe("primeira-melodia")
    expect(done).toEqual({})
  })
  it("retains a study goal across navigation and rejects invalid inversions", () => {
    for (const goal of [
      { kind: "song", id: "piano & duo", hands: "both" },
      { kind: "chord", type: "maj", root: 2, inversion: 1, hands: "left" },
      { kind: "scale", type: "major", root: 0, hands: "right" },
    ] as const) {
      const url = new URL(studyLink(goal), "http://localhost")
      expect(goalFromLink(url.pathname, url.searchParams)).toEqual(goal)
    }
    expect(goalFromLink("/acordes", new URLSearchParams("raiz=0&tipo=maj&mao=left&inversao=7"))).toBeNull()
  })
  it("migrates old slides, then resumes the most recent practical step", () => {
    const positions = { postura: { step: 5, at: start }, "ler-sol": { step: 1, at: start + 1, guided: true } }
    expect(resumeStep("postura", positions.postura)).toBe(1)
    expect(resumeStep("ler-sol", positions["ler-sol"])).toBe(1)
    expect(coursePath({}, positions).next?.id).toBe("ler-sol")
  })
  it("offers immediate assisted reviews and spaces out successful independent checks", () => {
    const unit = readings[0]
    const goal = foundationGoal(unit)
    const profile = emptyProfile(goal, unit.title)
    const review = (time: number) => nextReview({ [unit.id]: start }, { [goalKey(goal)]: profile }, time)
    const check: History = { ...lessonTask(unit.steps[checkpoint(unit)]), ...clean, at: start, accuracy: 100 }
    profile.history.push({ ...check, assisted: true })
    expect(review(start)?.priority).toBe(1)
    profile.history.unshift({ ...check, at: start + 1000 }, check)
    expect(review(start + 2000)).toBeUndefined()
    expect(review(afterDays(start, 1))?.priority).toBe(0)
    profile.history.unshift({ ...check, at: afterDays(start, 1) })
    expect(review(afterDays(start, 2))).toBeUndefined()
    expect(review(afterDays(start, 4))?.unit.id).toBe(unit.id)
  })
})
