import type { Hand } from "@/lib/music/fingering"
import type { MelodyNote, Piece } from "@/lib/music/melody"

/** A Standard MIDI File reduced to what a practice session needs. */
export interface MidiPart {
  /** track name, or a fallback */
  name: string
  channel: number
  notes: { midi: number; tick: number; dur: number }[]
}

export interface MidiData {
  ppq: number
  /** microseconds per quarter note (first tempo of the file) */
  usPerBeat: number
  /** quarter notes per bar (first time signature) */
  meter: number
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
  let usPerBeat = 500000
  let tempoSet = false
  let meter = 4
  let meterSet = false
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
        } else if (type === 0x51 && size === 3 && !tempoSet) {
          usPerBeat = (d.getUint8(p) << 16) | (d.getUint8(p + 1) << 8) | d.getUint8(p + 2)
          tempoSet = true
        } else if (type === 0x58 && size >= 2 && !meterSet) {
          meter = (d.getUint8(p) * 4) / 2 ** d.getUint8(p + 1)
          meterSet = true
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
        if (type === 0xc0 || type === 0xd0) {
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
      parts.push({ name: name || `Faixa ${t + 1}`, channel: ch, notes })
    }
  }

  if (!parts.some((x) => x.notes.length)) throw new MidiError("Não achei nenhuma nota nesse MIDI.")
  return { ppq, usPerBeat, meter: meterSet ? meter : 4, parts }
}

export type PartRole = Hand | "split" | "off"

const DRUMS = 9

/** A first guess: the highest part is the right hand, the lowest the left, drums are out. */
export function guessRoles(data: MidiData): PartRole[] {
  const avg = (x: MidiPart) => x.notes.reduce((s, n) => s + n.midi, 0) / x.notes.length
  const pitched = data.parts.map((x, i) => ({ i, avg: avg(x), n: x.notes.length })).filter((u) => data.parts[u.i].channel !== DRUMS)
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
  data.parts.forEach((part, i) => {
    const role = roles[i]
    if (!role || role === "off") return
    for (const n of part.notes) {
      const hand: Hand = role === "split" ? (n.midi >= 60 ? "right" : "left") : role
      notes.push({
        at: Math.round((n.tick / data.ppq) * SUB) / SUB,
        dur: Math.max(1 / SUB, Math.round((n.dur / data.ppq) * SUB) / SUB),
        midi: n.midi,
        hand,
      })
    }
  })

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

  // start at the bar where the music starts (skip silent intros)
  const first = Math.min(...out.map((n) => n.at))
  const shift = Math.floor(first / data.meter) * data.meter
  out = out.map((n) => ({ ...n, at: n.at - shift })).sort((a, b) => a.at - b.at || a.midi - b.midi)

  return {
    id: opts.id,
    title: opts.title,
    bpm: Math.round(60_000_000 / data.usPerBeat),
    meter: data.meter,
    notes: out,
  }
}
