import {
  buildChord,
  CHORD_TYPES,
  inversionNameForDegree,
  type BuiltChord,
  type ChordTone,
} from "./chords"
import { mod12, neutralSpelling, type Spelled } from "./notes"
import { buildScale } from "./scales"

export interface ChordMatch {
  chord: BuiltChord
  bassPc: number
  bass: Spelled
  /** the chord tone in the bass (undefined only if the bass isn't a chord tone) */
  bassTone?: ChordTone
  inversion: string
  isRootPosition: boolean
  /** degrees left out of the voicing (e.g. [5]) */
  omitted: number[]
  score: number
}

export interface NearMatch {
  chord: BuiltChord
  missing: number[]
  extra: number[]
}

export type Detection =
  | { kind: "empty" }
  | { kind: "note"; notes: number[]; pc: number }
  | {
      kind: "interval"
      notes: number[]
      pcs: number[]
      semitones: number
      matches: ChordMatch[]
    }
  | { kind: "chord"; notes: number[]; pcs: number[]; matches: ChordMatch[] }
  | { kind: "unknown"; notes: number[]; pcs: number[]; near: NearMatch[] }

const setEq = (a: Set<number>, b: Set<number>) =>
  a.size === b.size && [...a].every((x) => b.has(x))

function makeMatch(
  rootPc: number,
  typeId: string,
  bassPc: number,
  omitted: number[]
): ChordMatch {
  const chord = buildChord(rootPc, typeId)
  const bassTone = chord.tones.find((x) => x.pc === bassPc)
  const isRootPosition = bassPc === chord.rootPc
  return {
    chord,
    bassPc,
    bass: bassTone?.spelled ?? neutralSpelling(bassPc),
    bassTone,
    inversion: bassTone ? inversionNameForDegree(bassTone.degree) : "Baixo estranho",
    isRootPosition,
    omitted,
    score: chord.type.rank + (isRootPosition ? 0 : 6) + omitted.length * 4,
  }
}

/** Every chord interpretation of a pitch-class set, best first. */
export function matchChords(pcsIn: number[], bassPc: number): ChordMatch[] {
  const pcs = [...new Set(pcsIn.map(mod12))]
  const matches: ChordMatch[] = []
  for (const root of pcs) {
    const rel = new Set(pcs.map((p) => mod12(p - root)))
    for (const type of CHORD_TYPES) {
      const tset = new Set(type.tones.map(([s]) => s % 12))
      if (setEq(rel, tset)) {
        matches.push(makeMatch(root, type.id, bassPc, []))
      } else if (
        type.tones.length >= 4 &&
        tset.has(7) &&
        !rel.has(7) &&
        rel.size === tset.size - 1 &&
        [...rel].every((x) => tset.has(x))
      ) {
        matches.push(makeMatch(root, type.id, bassPc, [5]))
      }
    }
  }
  return matches.sort((a, b) => a.score - b.score)
}

/** Chords that are one note away from the played set. */
export function nearChords(pcsIn: number[], limit = 4): NearMatch[] {
  const pcs = new Set(pcsIn.map(mod12))
  const out: (NearMatch & { score: number })[] = []
  for (let root = 0; root < 12; root++) {
    const rel = new Set([...pcs].map((p) => mod12(p - root)))
    for (const type of CHORD_TYPES) {
      if (type.id === "5") continue
      const tset = new Set(type.tones.map(([s]) => s % 12))
      if (Math.abs(tset.size - rel.size) > 1) continue
      const missing = [...tset].filter((x) => !rel.has(x))
      const extra = [...rel].filter((x) => !tset.has(x))
      if (missing.length + extra.length !== 1) continue
      out.push({
        chord: buildChord(root, type.id),
        missing: missing.map((x) => mod12(x + root)),
        extra: extra.map((x) => mod12(x + root)),
        score: type.rank + (pcs.has(root) ? 0 : 3) + (missing.length ? 0 : 1),
      })
    }
  }
  return out
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map((m) => ({ chord: m.chord, missing: m.missing, extra: m.extra }))
}

export function detect(heldIn: number[]): Detection {
  const notes = [...new Set(heldIn)].sort((a, b) => a - b)
  if (notes.length === 0) return { kind: "empty" }
  const pcs = [...new Set(notes.map(mod12))]
  const bassPc = mod12(notes[0])
  if (pcs.length === 1) return { kind: "note", notes, pc: bassPc }
  if (pcs.length === 2) {
    const other = notes.find((n) => mod12(n) !== bassPc)!
    const semitones = notes.length === 2 ? other - notes[0] : mod12(other - notes[0])
    return {
      kind: "interval",
      notes,
      pcs,
      semitones,
      matches: matchChords(pcs, bassPc),
    }
  }
  const matches = matchChords(pcs, bassPc)
  if (matches.length) return { kind: "chord", notes, pcs, matches }
  return { kind: "unknown", notes, pcs, near: nearChords(pcs) }
}

/** Keys (major / natural minor / harmonic minor) that contain every pitch class. */
export function scalesContaining(
  pcsIn: number[],
  scaleIds = ["major", "minor", "harmonic-minor"]
) {
  const pcs = [...new Set(pcsIn.map(mod12))]
  const out: { rootPc: number; scaleId: string; root: Spelled; suffix: string }[] = []
  for (const scaleId of scaleIds) {
    for (let r = 0; r < 12; r++) {
      const s = buildScale(r, scaleId)
      if (pcs.every((p) => s.pcs.includes(p)))
        out.push({ rootPc: r, scaleId, root: s.root, suffix: s.type.suffix })
    }
  }
  return out
}

/** Exact pitch-class match, optionally requiring a bass note. */
export function isChordMatch(
  held: number[],
  targetPcs: number[],
  bassPc?: number | null
) {
  if (!held.length) return false
  const played = new Set(held.map(mod12))
  const target = new Set(targetPcs.map(mod12))
  if (!setEq(played, target)) return false
  if (bassPc != null && mod12(Math.min(...held)) !== mod12(bassPc)) return false
  return true
}
