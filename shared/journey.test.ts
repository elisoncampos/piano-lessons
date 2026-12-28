import { describe, it, expect } from "vitest"
import { addActivity, levelSize, localDate, newJournal, points, shiftDay, summarize } from "./journey.ts"

const exercise = {
  kind: "song" as const,
  title: "Melodia",
  at: new Date(2026, 11, 31, 23, 58).getTime(),
  accuracy: 100,
}
describe("histórico do aluno", () => {
  it("conta uma aula uma única vez, mesmo após refazer e trocar de dia", () => {
    const event = { kind: "lesson" as const, title: "Postura", lesson: "postura", at: exercise.at }
    const journal = addActivity(newJournal(), event)
    const repeated = addActivity(journal, { ...event, at: event.at + 180000 })
    expect(repeated).toBe(journal)
    expect(summarize(journal, "2027-01-01")).toMatchObject({ xp: 20, streak: 1, count: 1 })
  })
  it("mantém a sequência até o fim do dia seguinte e o recorde após uma pausa", () => {
    const one = addActivity(newJournal(), exercise)
    const two = addActivity(one, { ...exercise, at: exercise.at + 180000 })
    expect(localDate(exercise.at)).toBe("2026-12-31")
    expect(shiftDay("2027-01-01", -1)).toBe("2026-12-31")
    expect(summarize(two, "2027-01-02")).toMatchObject({ best: 2, streak: 2 })
    expect(summarize(two, "2027-01-03")).toMatchObject({ best: 2, streak: 0 })
    expect(summarize(newJournal(), "2027-01-03")).toMatchObject({ streak: 0, xp: 0, level: 1 })
  })
  it("concede bônus só sem ajuda e guarda o total mesmo fora das 40 últimas tentativas", () => {
    let journal = addActivity(newJournal(), { ...exercise, assisted: true })
    expect(points(journal.days["2026-12-31"])).toBe(10)
    for (let i = 0; i < 50; i++) journal = addActivity(journal, { ...exercise, assisted: false })
    const stats = summarize(journal, "2026-12-31")
    expect(stats).toMatchObject({
      xp: 760,
      count: 51,
      level: 1 + Math.floor(760 / levelSize),
      total: { perfect: 50, assessed: 51 },
    })
    expect(stats.badges.filter((b) => b.earned).map((b) => b.title)).toEqual([
      "Primeira nota",
      "De memória",
      "Repertório",
    ])
    expect(journal.recent.length).toBe(40)
  })
})
