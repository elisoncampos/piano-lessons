import { describe, expect, it } from "vitest"

import { piece } from "@/lib/music/melody"
import { GOOD_MS, gradeFor, multiplierFor, SongGame, type GameAudio, type GameMode } from "./song-game"

function fakeAudio() {
  const played: { midi: number; start: number }[] = []
  const clicks: { at: number; accent: boolean }[] = []
  let clock = 0
  const audio: GameAudio & { played: typeof played; clicks: typeof clicks; set: (t: number) => void } = {
    now: () => clock,
    latency: () => 0,
    schedule: (notes, start) => notes.forEach((n) => played.push({ midi: n.midi, start: start + n.at })),
    click: (at, accent) => clicks.push({ at, accent }),
    stopScheduled: () => {},
    played,
    clicks,
    set: (t) => (clock = t),
  }
  return audio
}

// 60 bpm: one beat = one second, so beats and seconds read the same
const tune = piece({ id: "t", title: "t", bpm: 60, meter: 4, right: "C4 D4 E4 F4", left: "C3:4" })

function game(mode: GameMode, hands: "right" | "left" | "both" = "right") {
  const audio = fakeAudio()
  const g = new SongGame({ notes: tune.notes, hands, mode, bpm: 60, meter: 4, audio })
  return { g, audio }
}

/** performance.now() for a song position, when play() was called at t = 0 */
const at = (g: SongGame, beat: number) => (beat - g.startPos) * 1000

describe("song game", () => {
  it("starts with the first notes just above the screen", () => {
    const { g } = game("rhythm")
    expect(g.startPos).toBe(-g.windowBeats)
    expect(g.mine.map((n) => n.midi)).toEqual([60, 62, 64, 65])
  })

  it("rhythm: judges by distance to the line, and builds a combo", () => {
    const { g } = game("rhythm")
    g.play(0)
    g.tick(at(g, 0))
    g.press(60, at(g, 0.02)) // 20 ms late
    g.tick(at(g, 1))
    g.press(62, at(g, 1 + 0.12)) // 120 ms late
    const s = g.getSnapshot()
    expect(s.perfect).toBe(1)
    expect(s.good).toBe(1)
    expect(s.combo).toBe(2)
    expect(s.score).toBe(150)
  })

  it("rhythm: a note that goes by is a miss and breaks the combo", () => {
    const { g } = game("rhythm")
    g.play(0)
    g.press(60, at(g, 0))
    g.tick(at(g, 1 + GOOD_MS / 1000 + 0.05))
    const s = g.getSnapshot()
    expect(s.miss).toBe(1)
    expect(s.combo).toBe(0)
  })

  it("rhythm: a key that matches nothing is wrong", () => {
    const { g } = game("rhythm")
    g.play(0)
    g.press(60, at(g, 0))
    g.press(70, at(g, 0.5))
    const s = g.getSnapshot()
    expect(s.wrong).toBe(1)
    expect(s.combo).toBe(0)
  })

  it("rhythm: a slow frame doesn't charge a miss after the notes that came later", () => {
    const { g } = game("rhythm")
    g.play(0)
    g.press(60, at(g, 0))
    // no frame between beat 0 and beat 3: the D at beat 1 goes by unseen
    g.press(64, at(g, 2))
    g.press(65, at(g, 3))
    g.tick(at(g, 3.05))
    const s = g.getSnapshot()
    expect(s.miss).toBe(1)
    expect(s.combo).toBe(2)
  })

  it("rhythm: the first note picks the octave", () => {
    const { g } = game("rhythm")
    g.play(0)
    g.press(72, at(g, 0))
    g.press(74, at(g, 1))
    expect(g.getSnapshot().offset).toBe(12)
    expect(g.getSnapshot().perfect).toBe(2)
  })

  it("rhythm: finishes with the score and a grade", () => {
    const { g } = game("rhythm")
    let done = null as null | ReturnType<SongGame["getSnapshot"]>["result"]
    g.onFinish((r) => (done = r))
    g.play(0)
    ;[60, 62, 64, 65].forEach((m, i) => g.press(m, at(g, i)))
    g.tick(at(g, 6))
    expect(done).not.toBeNull()
    expect(done!.grade).toBe("SS")
    expect(done!.full).toBe(true)
    expect(done!.score).toBe(400)
  })

  it("grades: SS flawless, S needs no misses, then by accuracy", () => {
    const base = { mode: "rhythm" as const, perfect: 0, good: 0, miss: 0, wrong: 0, errors: 0, total: 20 }
    expect(gradeFor({ ...base, perfect: 20, accuracy: 1 })).toBe("SS")
    expect(gradeFor({ ...base, perfect: 18, good: 2, accuracy: 0.96 })).toBe("S")
    expect(gradeFor({ ...base, perfect: 19, miss: 1, accuracy: 0.95 })).toBe("A")
    expect(gradeFor({ ...base, accuracy: 0.85 })).toBe("B")
    expect(gradeFor({ ...base, accuracy: 0.4 })).toBe("D")
    expect(gradeFor({ ...base, mode: "wait", errors: 0, accuracy: 1 })).toBe("SS")
  })

  it("counts the last beats before the first note", () => {
    const { g } = game("rhythm")
    g.play(0)
    g.tick(at(g, -3.5))
    expect(g.getSnapshot().countIn).toBe(4)
    g.tick(at(g, -0.5))
    expect(g.getSnapshot().countIn).toBe(1)
    g.tick(at(g, 0.1))
    expect(g.getSnapshot().countIn).toBeNull()
  })

  it("multiplier grows every ten notes in a row, up to four", () => {
    expect([0, 9, 10, 19, 20, 30, 99].map(multiplierFor)).toEqual([1, 1, 2, 2, 3, 4, 4])
  })

  it("wait: the clock stops on a note until it's played", () => {
    const { g } = game("wait")
    g.play(0)
    g.tick(at(g, 3))
    expect(g.pos).toBe(0)
    expect(g.getSnapshot().waiting).toBe(true)
    g.press(60, at(g, 3))
    g.tick(at(g, 3) + 500)
    expect(g.pos).toBeCloseTo(0.5)
    g.tick(at(g, 3) + 5000)
    expect(g.pos).toBe(1)
  })

  it("wait: a wrong key counts an error and doesn't move on", () => {
    const { g } = game("wait")
    g.play(0)
    g.tick(at(g, 0))
    g.press(61, at(g, 0))
    expect(g.getSnapshot().errors).toBe(1)
    expect(g.getSnapshot().wrongMidi).toBe(61)
    expect(g.getSnapshot().stepIndex).toBe(0)
  })

  it("wait: the other hand plays along, but not past the note you owe", () => {
    const { g, audio } = game("wait")
    g.play(0)
    g.tick(at(g, 0))
    expect(audio.played).toEqual([]) // the left-hand C3 starts with your C4: it waits for you
    g.press(60, at(g, 0))
    g.tick(at(g, 0) + 16)
    expect(audio.played.map((p) => p.midi)).toEqual([48])
  })

  it("listen: the app plays both hands", () => {
    const { g, audio } = game("listen")
    g.play(0)
    g.tick(at(g, 4))
    expect(audio.played.map((p) => p.midi).sort()).toEqual([48, 60, 62, 64, 65])
  })

  it("seeking skips what came before and the run no longer counts as full", () => {
    const { g } = game("rhythm")
    g.seekBar(1)
    expect(g.mine.every((n) => n.result === null || n.result === "skip")).toBe(true)
    g.play(0)
    g.tick(1e6)
    expect(g.getSnapshot().result?.full).toBe(false)
  })

  it("metronome ticks every beat, louder on the first of the bar", () => {
    const audio = fakeAudio()
    const g = new SongGame({ notes: tune.notes, hands: "right", mode: "listen", bpm: 60, meter: 4, metronome: true, audio })
    g.play(0)
    g.tick(at(g, 0))
    expect(audio.clicks.length).toBeGreaterThan(0)
    expect(audio.clicks.filter((c) => c.accent).length).toBeGreaterThan(0)
  })
})
