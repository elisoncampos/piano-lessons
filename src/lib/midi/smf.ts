import type { Hand } from "@/lib/music/fingering"
import { withFingers } from "@/lib/music/auto-fingering"
import type { MelodyNote, Piece } from "@/lib/music/melody"

/** A Standard MIDI File reduced to what a practice session needs. */
export interface MidiPart {
  /** track name, or a fallback */
  name: string
  channel: number
  /** General MIDI program (0 = grand piano) */
  program: number
  notes: { midi: number; tick: number; dur: number }[]
}

export interface MidiData {
  ppq: number
  /** microseconds per quarter note: the tempo most of the file is played at */
  usPerBeat: number
  /** quarter notes per bar: the time signature most of the file is in */
  meter: number
  /** a tick where a bar of that meter starts (pickups and odd bars shift the bar lines) */
  downbeat: number
  parts: MidiPart[]
}

export class MidiError extends Error {}

/** Parses a .mid file (format 0 or 1). Parts are split per track and channel. */
export function parseMidi(buffer: ArrayBuffer): MidiData {
  const d = new DataView(buffer)
  let p = 0
  const need = (n: number) => {
    if (p + n > d.byteLength) throw new MidiError("O arquivo MIDI está incompleto.")
  }
  const u8 = () => {
    need(1)
    return d.getUint8(p++)
  }
  const tag = () => {
    need(4)
    let s = ""
    for (let i = 0; i < 4; i++) s += String.fromCharCode(d.getUint8(p + i))
    p += 4
    return s
  }
  const u32 = () => {
    need(4)
    const v = d.getUint32(p)
    p += 4
    return v
  }
  const vlq = () => {
    let v = 0
    for (let i = 0; i < 4; i++) {
      const b = u8()
      v = (v << 7) | (b & 0x7f)
      if (!(b & 0x80)) return v
    }
    throw new MidiError("O arquivo MIDI tem um número inválido.")
  }

  if (d.byteLength < 14 || tag() !== "MThd") throw new MidiError("Esse arquivo não é um MIDI.")
  const headerLen = u32()
  const tracks = d.getUint16(p + 2)
  const division = d.getUint16(p + 4)
  p += headerLen
  if (division & 0x8000) throw new MidiError("Esse MIDI usa um formato de tempo que não é suportado.")

  const ppq = division
  // tempo and time signature changes, in file order (a later one at the same tick wins)
  const tempos: Change[] = []
  const meters: Change[] = []
  const programs = new Map<number, number>()
  const parts: MidiPart[] = []

  for (let t = 0; t < tracks && p + 8 <= d.byteLength; t++) {
    const id = tag()
    const len = u32()
    const end = Math.min(p + len, d.byteLength)
    if (id !== "MTrk") {
      p = end
      t--
      continue
    }
    let tick = 0
    let running = 0
    let name = ""
    const byChannel = new Map<number, MidiPart["notes"]>()
    const open = new Map<number, number[]>()

    const close = (ch: number, key: number, at: number) => {
      const starts = open.get(ch * 128 + key)
      const start = starts?.shift()
      if (start == null) return
      const list = byChannel.get(ch) ?? []
      list.push({ midi: key, tick: start, dur: Math.max(1, at - start) })
      byChannel.set(ch, list)
    }

    while (p < end) {
      tick += vlq()
      let status = d.getUint8(p)
      if (status & 0x80) p++
      else if (running) status = running
      else throw new MidiError("O arquivo MIDI está corrompido.")

      if (status === 0xff) {
        const type = u8()
        const size = vlq()
        need(size)
        if (type === 0x03 && !name) {
          name = new TextDecoder("latin1").decode(new Uint8Array(buffer, p, size)).trim()
        } else if (type === 0x51 && size === 3) {
          tempos.push({ tick, value: (d.getUint8(p) << 16) | (d.getUint8(p + 1) << 8) | d.getUint8(p + 2) })
        } else if (type === 0x58 && size >= 2) {
          meters.push({ tick, value: (d.getUint8(p) * 4) / 2 ** d.getUint8(p + 1) })
        }
        p += size
        running = 0
      } else if (status === 0xf0 || status === 0xf7) {
        p += vlq()
        running = 0
      } else {
        running = status
        const type = status & 0xf0
        const ch = status & 0x0f
        if (type === 0xc0) {
          programs.set(ch, u8())
        } else if (type === 0xd0) {
          u8()
        } else {
          const a = u8()
          const b = u8()
          if (type === 0x90 && b > 0) {
            const k = ch * 128 + a
            open.set(k, [...(open.get(k) ?? []), tick])
          } else if (type === 0x80 || type === 0x90) {
            close(ch, a, tick)
          }
        }
      }
    }
    // notes never released end with the track
    for (const [k, starts] of open) while (starts.length) close(Math.floor(k / 128), k % 128, tick)
    p = end

    for (const [ch, notes] of byChannel) {
      if (!notes.length) continue
      notes.sort((a, b) => a.tick - b.tick || a.midi - b.midi)
      parts.push({ name: name || `Faixa ${t + 1}`, channel: ch, program: programs.get(ch) ?? 0, notes })
    }
  }

  if (!parts.some((x) => x.notes.length)) throw new MidiError("Não achei nenhuma nota nesse MIDI.")
  const end = Math.max(...parts.flatMap((x) => x.notes.map((n) => n.tick + n.dur)))
  const tempo = longest(tempos, 500000, end, (us) => Math.round(60_000_000 / us))
  const meter = longest(meters, 4, end, (m) => m)
  // each stretch in that meter starts on a bar line: keep the bar lines most of them agree on
  const bar = Math.max(1, Math.round(meter.value * ppq))
  const offsets = new Map<number, number>()
  for (const s of meter.stretches) offsets.set(s.tick % bar, (offsets.get(s.tick % bar) ?? 0) + s.span)
  const downbeat = [...offsets].reduce((a, b) => (b[1] > a[1] ? b : a), [0, -1])[0]
  return { ppq, usPerBeat: tempo.value, meter: meter.value, downbeat, parts }
}

interface Change {
  tick: number
  value: number
}

/**
 * The value that lasts the longest between tick 0 and `end`: MIDI files often open with a
 * placeholder tempo, slow down for a few bars or slip in an odd bar. `key` groups values
 * that count as the same; `stretches` are where the winner holds.
 */
function longest(changes: Change[], fallback: number, end: number, key: (v: number) => number) {
  // sort is stable: of two changes on the same tick, the later one in the file wins
  const list = [{ tick: 0, value: fallback }, ...changes].sort((a, b) => a.tick - b.tick)
  const spans = list.map((c, i) => ({ ...c, span: Math.max(0, Math.min(list[i + 1]?.tick ?? end, end) - c.tick) }))
  const total = new Map<number, number>()
  for (const s of spans) total.set(key(s.value), (total.get(key(s.value)) ?? 0) + s.span)
  const best = [...total].reduce((a, b) => (b[1] > a[1] ? b : a))[0]
  const stretches = spans.filter((s) => key(s.value) === best && s.span > 0)
  return { value: stretches[0]?.value ?? fallback, stretches }
}

export type PartRole = Hand | "split" | "off"

const DRUMS = 9
/** General MIDI 112 and up: percussion and sound effects (a gunshot, the sea...) */
const EFFECTS = 112

/** A first guess: the highest part is the right hand, the lowest the left, drums and sound effects are out. */
export function guessRoles(data: MidiData): PartRole[] {
  const avg = (x: MidiPart) => x.notes.reduce((s, n) => s + n.midi, 0) / x.notes.length
  const pitched = data.parts
    .map((x, i) => ({ i, avg: avg(x), n: x.notes.length }))
    .filter((u) => data.parts[u.i].channel !== DRUMS && data.parts[u.i].program < EFFECTS)
  // tiny parts (a stray note or two) only count when there's nothing else
  const solid = pitched.filter((u) => u.n >= 4)
  const ok = (solid.length ? solid : pitched).sort((a, b) => b.avg - a.avg)
  const roles: PartRole[] = data.parts.map(() => "off")
  // piano files often name their tracks: "Right Hand", "Piano LH", "Mão esquerda"...
  const named = pitched.map((u) => ({ ...u, hand: handFromName(data.parts[u.i].name) }))
  if (named.some((u) => u.hand)) {
    for (const u of named) if (u.hand) roles[u.i] = u.hand
    return roles
  }
  if (ok.length === 1) roles[ok[0].i] = "split"
  else if (ok.length > 1) {
    roles[ok[0].i] = "right"
    roles[ok[ok.length - 1].i] = "left"
  }
  return roles
}

function handFromName(name: string): Hand | null {
  if (/\b(lh|l\.h\.|left|esquerda|esq|bass|baixo)\b/i.test(name)) return "left"
  if (/\b(rh|r\.h\.|right|direita|dir|melody|melodia)\b/i.test(name)) return "right"
  return null
}

const SUB = 12 // onsets snap to 1/12 of a beat (16ths and triplets)

/** Turns the chosen parts into a piece. "simplify" keeps one note at a time per hand. */
export function pieceFromMidi(
  data: MidiData,
  roles: PartRole[],
  opts: { id: string; title: string; simplify: boolean }
): Piece {
  const notes: MelodyNote[] = []
  const shared: MelodyNote[] = []
  data.parts.forEach((part, i) => {
    const role = roles[i]
    if (!role || role === "off") return
    for (const n of part.notes) {
      const note: MelodyNote = {
        at: Math.round((n.tick / data.ppq) * SUB) / SUB,
        dur: Math.max(1 / SUB, Math.round((n.dur / data.ppq) * SUB) / SUB),
        midi: n.midi,
        hand: role === "split" ? "right" : role,
      }
      notes.push(note)
      if (role === "split") shared.push(note)
    }
  })
  splitHands(shared)

  let out = notes
  if (opts.simplify) {
    const keep = new Map<string, MelodyNote>()
    for (const n of notes) {
      const k = `${n.hand}@${n.at}`
      const cur = keep.get(k)
      if (!cur || (n.hand === "right" ? n.midi > cur.midi : n.midi < cur.midi)) keep.set(k, n)
    }
    out = [...keep.values()]
  }

  // start at the bar where the music starts (skip silent intros), on the file's bar lines
  const first = Math.min(...out.map((n) => n.at))
  const downbeat = data.downbeat / data.ppq
  const shift = downbeat + Math.floor((first - downbeat) / data.meter) * data.meter
  out = out
    .map((n) => ({ ...n, at: Math.round((n.at - shift) * SUB) / SUB }))
    .sort((a, b) => a.at - b.at || a.midi - b.midi)

  // MIDI files carry no fingering: work one out for each hand
  return withFingers({
    id: opts.id,
    title: opts.title,
    bpm: Math.round(60_000_000 / data.usPerBeat),
    meter: data.meter,
    notes: out,
  })
}

/** Where each hand starts, before the music moves them: an octave above and below middle C. */
const START = { right: 72, left: 48 }
/** How fast a hand's place follows the notes it plays (0 = never, 1 = jumps to them). */
const FOLLOW = 0.3
/** The widest a hand plays at once without strain, in semitones. */
const REACH = 12

/**
 * Both staves in one part (common in piano MIDIs): gives each note to a hand, onset by onset.
 * Each hand has a place on the keyboard that follows what it plays; a chord is cut where
 * the notes sit closest to the two places, without stretching a hand past an octave.
 */
export function splitHands(notes: MelodyNote[]) {
  const byOnset = new Map<number, MelodyNote[]>()
  for (const n of notes) byOnset.set(n.at, [...(byOnset.get(n.at) ?? []), n])
  let right = START.right
  let left = START.left
  for (const at of [...byOnset.keys()].sort((a, b) => a - b)) {
    const group = byOnset.get(at)!.sort((a, b) => a.midi - b.midi)
    const strain = (hand: MelodyNote[]) => (hand.length ? 6 * Math.max(0, hand.at(-1)!.midi - hand[0].midi - REACH) : 0)
    let cut = 0
    let best = Infinity
    // notes below the cut go to the left hand
    for (let k = 0; k <= group.length; k++) {
      const l = group.slice(0, k)
      const r = group.slice(k)
      const cost =
        l.reduce((s, n) => s + Math.abs(n.midi - left), 0) +
        r.reduce((s, n) => s + Math.abs(n.midi - right), 0) +
        strain(l) +
        strain(r)
      if (cost < best) {
        best = cost
        cut = k
      }
    }
    group.forEach((n, i) => (n.hand = i < cut ? "left" : "right"))
    const mean = (ns: MelodyNote[]) => ns.reduce((s, n) => s + n.midi, 0) / ns.length
    if (cut > 0) left += (mean(group.slice(0, cut)) - left) * FOLLOW
    if (cut < group.length) right += (mean(group.slice(cut)) - right) * FOLLOW
    // the hands don't cross: keep them a fifth apart at least
    if (right - left < 7) {
      const mid = (right + left) / 2
      right = mid + 3.5
      left = mid - 3.5
    }
  }
}
