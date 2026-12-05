import { describe, expect, it } from "vitest"

import { evennessScore } from "../evenness"

import {
  buildChord,
  buildScale,
  chordSymbol,
  detect,
  fingerCrossings,
  fingerGroups,
  formatNote,
  harmonize,
  isChordMatch,
  isCrossing,
  romanSymbol,
  sameFingering,
  scaleRun,
  SCALE_BY_ID,
  scalesContaining,
  voicing,
  whereChordAppears,
} from "./index"

const names = (xs: { spelled: Parameters<typeof formatNote>[0] }[]) =>
  xs.map((x) => formatNote(x.spelled)).join(" ")

describe("scales", () => {
  it("spells major scales with one letter per degree", () => {
    expect(names(buildScale(0, "major").notes)).toBe("C D E F G A B")
    expect(names(buildScale(5, "major").notes)).toBe("F G A B♭ C D E")
    expect(names(buildScale(6, "major").notes)).toBe("F♯ G♯ A♯ B C♯ D♯ E♯")
    expect(names(buildScale(1, "major").notes)).toBe("D♭ E♭ F G♭ A♭ B♭ C")
  })

  it("picks sensible minor roots", () => {
    expect(names(buildScale(1, "minor").notes)).toBe("C♯ D♯ E F♯ G♯ A B")
    expect(names(buildScale(9, "harmonic-minor").notes)).toBe(
      "A B C D E F G♯"
    )
    expect(names(buildScale(10, "minor").notes)).toBe("B♭ C D♭ E♭ F G♭ A♭")
  })

  it("builds step formulas", () => {
    expect(buildScale(0, "major").stepSymbols.join(" ")).toBe("T T S T T T S")
    expect(buildScale(9, "harmonic-minor").stepSymbols.join(" ")).toBe(
      "T S T T S T½ S"
    )
  })

  it("spells blues scale", () => {
    expect(names(buildScale(9, "blues").notes)).toBe("A C D E♭ E G")
  })

  it("builds practice runs", () => {
    expect(scaleRun(SCALE_BY_ID.major, "up")).toEqual([0, 2, 4, 5, 7, 9, 11, 12])
    expect(scaleRun(SCALE_BY_ID.major, "down")).toEqual([
      0, -1, -3, -5, -7, -8, -10, -12,
    ])
    expect(scaleRun(SCALE_BY_ID["minor-pentatonic"], "updown")).toEqual([
      0, 3, 5, 7, 10, 12, 10, 7, 5, 3, 0,
    ])
  })
})

describe("chords", () => {
  it("spells chords", () => {
    expect(names(buildChord(2, "m7").tones)).toBe("D F A C")
    expect(names(buildChord(0, "dim7").tones)).toBe("C E♭ G♭ B𝄫")
    expect(names(buildChord(6, "maj").tones)).toBe("F♯ A♯ C♯")
    expect(names(buildChord(1, "maj").tones)).toBe("D♭ F A♭")
    expect(names(buildChord(1, "min").tones)).toBe("C♯ E G♯")
  })

  it("formats symbols in both styles", () => {
    const c = buildChord(0, "maj7")
    expect(chordSymbol(c, "br")).toBe("C7M")
    expect(chordSymbol(c, "intl")).toBe("Cmaj7")
    expect(chordSymbol(c, "br", "solfege")).toBe("Dó7M")
  })

  it("voices inversions", () => {
    const c = buildChord(0, "maj")
    expect(voicing(c, 0, 60)).toEqual([60, 64, 67])
    expect(voicing(c, 1, 60)).toEqual([64, 67, 72])
    expect(voicing(c, 2, 60)).toEqual([55, 60, 64])
    const add9 = buildChord(0, "add9")
    expect(voicing(add9, 0, 60)).toEqual([60, 64, 67, 74])
  })
})

describe("harmony", () => {
  it("harmonizes the major scale", () => {
    const triads = harmonize(0, "major", 3)!
    expect(triads.map((d) => romanSymbol(d, "br")).join(" ")).toBe(
      "I IIm IIIm IV V VIm VII°"
    )
    const tetrads = harmonize(0, "major", 4)!
    expect(tetrads.map((d) => chordSymbol(d.chord, "br")).join(" ")).toBe(
      "C7M Dm7 Em7 F7M G7 Am7 Bm7(♭5)"
    )
  })

  it("spells chords inside the key", () => {
    const f = harmonize(5, "major", 3)!
    expect(chordSymbol(f[3].chord, "br")).toBe("B♭")
    expect(names(f[3].chord.tones)).toBe("B♭ D F")
  })

  it("harmonizes the harmonic minor", () => {
    const t = harmonize(9, "harmonic-minor", 4)!
    expect(t.map((d) => romanSymbol(d, "br")).join(" ")).toBe(
      "Im7M IIm7(♭5) ♭III7M(♯5) IVm7 V7 ♭VI7M VII°"
    )
  })

  it("finds where a chord appears", () => {
    const occ = whereChordAppears(7, "7") // G7
    expect(
      occ.map((o) => `${formatNote(o.scaleRoot)} ${o.scaleId} ${o.dc.numeral}`)
    ).toEqual(["C major V", "A minor ♭VII", "C harmonic-minor V"])
  })
})

describe("detection", () => {
  const top = (held: number[], style: "br" | "intl" = "br") => {
    const d = detect(held)
    if (d.kind !== "chord" && d.kind !== "interval") return d.kind
    const m = d.matches[0]
    return m ? chordSymbol(m.chord, style, "letter", m.bass) : d.kind
  }

  it("detects triads and inversions", () => {
    expect(top([60, 64, 67])).toBe("C")
    expect(top([64, 67, 72])).toBe("C/E")
    expect(top([55, 60, 64])).toBe("C/G")
    expect(top([57, 60, 64])).toBe("Am")
    expect(top([48, 64, 67, 72, 76])).toBe("C")
  })

  it("prefers the bass as root on ambiguous sets", () => {
    expect(top([60, 64, 67, 69])).toBe("C6")
    expect(top([57, 60, 64, 67])).toBe("Am7")
    expect(top([60, 62, 67])).toBe("Csus2")
  })

  it("detects tetrads and extensions", () => {
    expect(top([55, 59, 62, 65])).toBe("G7")
    expect(top([59, 62, 65, 69])).toBe("Bm7(♭5)")
    expect(top([60, 64, 67, 71, 74])).toBe("C7M(9)")
    expect(top([60, 64, 67, 71, 74], "intl")).toBe("Cmaj9")
  })

  it("accepts omitted fifths", () => {
    const d = detect([60, 64, 70])
    expect(d.kind).toBe("chord")
    if (d.kind === "chord") {
      expect(chordSymbol(d.matches[0].chord, "br")).toBe("C7")
      expect(d.matches[0].omitted).toEqual([5])
    }
  })

  it("reports notes, intervals and unknown sets", () => {
    expect(detect([]).kind).toBe("empty")
    expect(detect([60, 72]).kind).toBe("note")
    const iv = detect([60, 64])
    expect(iv.kind).toBe("interval")
    if (iv.kind === "interval") expect(iv.semitones).toBe(4)
    const u = detect([60, 61, 62])
    expect(u.kind).toBe("unknown")
  })

  it("suggests near chords", () => {
    const u = detect([60, 63, 64, 67]) // C with both thirds
    expect(u.kind).not.toBe("empty")
    const u2 = detect([60, 61, 64, 67])
    expect(u2.kind).toBe("unknown")
    if (u2.kind === "unknown")
      expect(u2.near.map((n) => chordSymbol(n.chord, "br"))).toContain("C")
  })

  it("matches targets", () => {
    expect(isChordMatch([48, 64, 67], [0, 4, 7])).toBe(true)
    expect(isChordMatch([64, 67, 72], [0, 4, 7], 0)).toBe(false)
    expect(isChordMatch([64, 67, 72], [0, 4, 7], 4)).toBe(true)
    expect(isChordMatch([60, 64], [0, 4, 7])).toBe(false)
  })

  it("lists scales containing notes", () => {
    const s = scalesContaining([0, 4, 7, 11], ["major"])
    expect(s.map((x) => formatNote(x.root))).toEqual(["C", "G"])
  })
})

import { chordFingering, chordHands, chordRecipe, runFingering, scaleFingering, scaleFingerSteps, stepsSentence } from "./index"

describe("fingering", () => {
  it("returns standard scale fingerings", () => {
    expect(scaleFingering(0, "major", "right")).toEqual([1, 2, 3, 1, 2, 3, 4, 5])
    expect(scaleFingering(0, "major", "left")).toEqual([5, 4, 3, 2, 1, 3, 2, 1])
    expect(scaleFingering(10, "major", "right")).toEqual([4, 1, 2, 3, 1, 2, 3, 4])
    expect(scaleFingering(9, "harmonic-minor", "right")).toEqual([1, 2, 3, 1, 2, 3, 4, 5])
    expect(scaleFingering(0, "dorian", "right")).toBeNull()
  })

  it("extends to two octaves", () => {
    expect(scaleFingering(0, "major", "right", 2)).toEqual([1, 2, 3, 1, 2, 3, 4, 1, 2, 3, 1, 2, 3, 4, 5])
    expect(scaleFingering(0, "major", "left", 2)).toEqual([5, 4, 3, 2, 1, 3, 2, 1, 4, 3, 2, 1, 3, 2, 1])
  })

  it("mirrors fingers for runs", () => {
    expect(runFingering([1, 2, 3], "updown")).toEqual([1, 2, 3, 2, 1])
    expect(runFingering([1, 2, 3], "down")).toEqual([3, 2, 1])
  })

  it("suggests chord fingers", () => {
    expect(chordFingering([60, 64, 67], "right")).toEqual([1, 3, 5])
    expect(chordFingering([64, 67, 72], "right")).toEqual([1, 2, 5])
    expect(chordFingering([55, 60, 64], "left")).toEqual([5, 2, 1])
    expect(chordFingering([60, 64, 67, 71], "right")).toEqual([1, 2, 3, 5])
    expect(chordHands([60, 64, 67, 74])).toEqual({
      left: { notes: [60], fingers: [5] },
      right: { notes: [64, 67, 74], fingers: [1, 2, 5] },
    })
  })

  it("explains in words", () => {
    expect(chordRecipe(buildChord(0, "maj"), "letter")).toBe("Comece no C, suba 4 semitons até o E e mais 3 até o G.")
    const steps = scaleFingerSteps(buildScale(0, "major"), [1, 2, 3, 1, 2, 3, 4, 5], "right", "letter")
    expect(steps[1]).toBe("Depois do E (dedo 3), passe o polegar por baixo até o F.")
    expect(stepsSentence(buildScale(0, "major"))).toBe("Repare: os semitons ficam entre o 3º e o 4º e entre o 7º e o 8º.")
  })
})

describe("scale study", () => {
  it("cuts a fingering into hand positions", () => {
    const c = scaleFingering(0, "major", "right")!
    expect(fingerCrossings(c, "right")).toEqual([3])
    expect(fingerGroups(c, "right")).toEqual([
      [0, 1, 2],
      [3, 4, 5, 6, 7],
    ])
    // left hand: the 3rd finger crosses over the thumb, from G to A
    const cl = scaleFingering(0, "major", "left")!
    expect(fingerGroups(cl, "left")).toEqual([
      [0, 1, 2, 3, 4],
      [5, 6, 7],
    ])
    // B♭ major starts on the 4th finger: two thumb crossings in one octave
    expect(fingerCrossings(scaleFingering(10, "major", "right")!, "right")).toEqual([1, 4])
  })

  it("knows where the hand moves, going up or down", () => {
    expect(isCrossing(4, 5, 3, 1, "right")).toBe(true) // E→F, thumb under
    expect(isCrossing(5, 4, 1, 3, "right")).toBe(true) // F→E, 3 over the thumb
    expect(isCrossing(0, 2, 1, 2, "right")).toBe(false)
    expect(isCrossing(7, 9, 1, 3, "left")).toBe(true) // G→A, 3 over the thumb
    expect(isCrossing(0, 2, 5, 4, "left")).toBe(false)
  })

  it("groups keys that share a fingering", () => {
    expect(sameFingering(0, "major", "right").sort((a, b) => a - b)).toEqual([2, 4, 7, 9, 11])
    expect(sameFingering(6, "major", "right")).toEqual([])
    expect(sameFingering(0, "dorian", "right")).toEqual([])
  })

  it("scores how even a run was", () => {
    expect(evennessScore([300, 300, 300, 300])).toBe(100)
    expect(evennessScore([300, 300, 600, 300])).toBeLessThan(80)
  })
})
