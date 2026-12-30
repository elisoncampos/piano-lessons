import "@vexflow-fonts/bravura/index.css"
import { useLayoutEffect, useMemo, useRef, type RefObject } from "react"
import type { SongGame } from "@/lib/game/song-game"
import type { Hands, MelodyNote } from "@/lib/music/melody"
import type { Hand } from "@/lib/music/fingering"
import { figure, firstVisible, notationEvents, staffStep } from "@/lib/music/score"
import { midiLabel } from "@/lib/music/notes"
import { useSettings } from "@/store/settings"
import { cn } from "@/lib/utils"

interface Props {
  notes: MelodyNote[]
  hands?: Hands
  meter: number
  shift?: number
  beat?: number
  game?: SongGame
  /** NoteHighway owns the playback clock and repaints this staff after each tick. */
  frameRef?: RefObject<(() => void) | null>
  roll: boolean
  firstBar?: number
  light?: boolean
  className?: string
}

// Bravura uses a four-space em square. Draw only the visible beats, even for long imports.
export function ScoreRoll({
  notes,
  hands: active = "both",
  meter,
  beat = 0,
  shift: transposition = 0,
  game,
  frameRef,
  roll,
  firstBar = 0,
  light = false,
  className,
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const notation = useSettings((s) => s.notation)
  const time = useRef(beat)
  const paint = useRef<() => void>(() => {})
  const events = useMemo(() => notationEvents(notes, meter), [notes, meter])
  useLayoutEffect(() => {
    time.current = beat
    paint.current()
  }, [beat])
  useLayoutEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx || !notes.length) return
    const hands = (["right", "left"] as const).filter((hand) => notes.some((n) => n.hand === hand))
    let w = 0,
      h = 0,
      alive = true
    const maxDur = notes.reduce((max, n) => Math.max(max, n.dur), 0)
    const end = notes.reduce((max, n) => Math.max(max, n.at + n.dur), 0)
    const high = notes.reduce((max, n) => Math.max(max, n.midi), 0)
    const low = notes.reduce((min, n) => Math.min(min, n.midi), 128)
    // Leave room for ledger lines and ties, without rescaling the staff as notes move.
    const extent = notes.reduce((n, note) => Math.max(n, Math.abs(staffStep(note.midi, note.hand))), 0)
    let previousShift = 0,
      reach = extent
    const labels = notes.map((n) => midiLabel(n.midi, notation))
    const line = (x: number, y: number, u: number, v: number, color: string, size = 1) => {
      ctx.beginPath()
      ctx.strokeStyle = color
      ctx.lineWidth = size
      ctx.moveTo(x, y)
      ctx.lineTo(u, v)
      ctx.stroke()
    }
    const text = (value: string, x: number, y: number, color: string, font: string) => {
      ctx.fillStyle = color
      ctx.font = font
      ctx.fillText(value, x, y)
    }
    const draw = () => {
      if (!w || !h) return
      const pos = game?.pos ?? time.current
      const shift = game?.shift ?? transposition
      const snap = game?.getSnapshot()
      const ppb = Math.min(114, Math.max(52, w / 11))
      const playhead = Math.max(105, w * 0.225)
      const x = (at: number) => playhead + (at - pos) * ppb
      const left = pos - playhead / ppb
      const right = pos + (w - playhead) / ppb
      const staffHeight = roll ? h * (hands.length === 2 ? 0.64 : 0.52) : h
      const row = staffHeight / hands.length
      if (shift !== previousShift) {
        previousShift = shift
        reach = shift
          ? notes.reduce((n, note) => Math.max(n, Math.abs(staffStep(note.midi + shift, note.hand))), 0)
          : extent
      }
      const gap = Math.min(16, row / Math.max(game ? 9.25 : 11, reach + 3))
      const font = gap * 4 + "px Bravura"
      const mid = (hand: Hand) => row * (hands.indexOf(hand) + 0.5) + 3
      const rail = Math.max(58, gap * 5)
      const top = mid(hands[0]) - 2 * gap
      const bottom = mid(hands[hands.length - 1]) + 2 * gap
      const ink = (light ? "#202331" : "#e0e7f5")
      const bg = (light ? "#ffffff" : "#111728")
      const color = (i: number, at: number, dur: number) => {
        const note = game?.notes[i]
        if (note?.result === "miss") return "#fb7185"
        if (note?.result === "perfect" || note?.result === "good") return "#6ee7b7"
        if (
          (note && !note.mine && game?.mode !== "listen") ||
          (!game && active !== "both" && notes[i].hand !== active)
        )
          return at + dur <= pos ? "#4c5670" : "#8391ab"
        if (pos >= at - 0.002 && pos < at + dur - 0.002) return (light ? "#b45309" : "#ffcc54")
        if (at + dur <= pos) return "#64748b"
        return notes[i].hand === "right" ? (light ? "#2374ac" : "#78d4ff") : (light ? "#ae5224" : "#ffab72")
      }
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)
      ctx.textBaseline = "alphabetic"
      ctx.textAlign = "center"
      if (roll) {
        ctx.fillStyle = (light ? "#f8fafc" : "#0b1020")
        ctx.fillRect(0, staffHeight, w, h - staffHeight)
      }
      const rh = Math.min(24, (h - staffHeight - 8) / Math.max(6, high - low + 1))
      const ry = (m: number) => staffHeight + (h - staffHeight) / 2 + ((high + low - 2 * m) * rh) / 2
      if (roll) for (let m = low; m <= high; m++) line(rail, ry(m) + rh / 2, w, ry(m) + rh / 2, (light ? "#e7ebf1" : "#182034"))
      ctx.save()
      ctx.beginPath()
      ctx.rect(rail, 0, w - rail, h)
      ctx.clip()
      for (let b = Math.max(0, Math.floor(left)); b <= Math.min(end + 0.01, right + 1); b++) {
        if (roll) line(x(b), staffHeight, x(b), h, (light ? "#e7ebf1" : "#222c45"))
      }
      for (
        let b = Math.max(0, Math.floor(left / meter));
        b <= Math.min(Math.ceil(end / meter), right / meter + 1);
        b++
      ) {
        const bx = x(b * meter) - gap * 1.7
        line(bx, top, bx, bottom, "#8591ac")
        if (roll) line(x(b * meter), staffHeight, x(b * meter), h, (light ? "#d5dbe4" : "#39445e"))
        if (b * meter < end) text(String(firstBar + b + 1), bx + 6, 14, "#99a8c4", "11px system-ui")
      }
      for (const hand of hands)
        for (let n = -2; n <= 2; n++) line(rail, mid(hand) + n * gap, w, mid(hand) + n * gap, "#718099")
      ctx.fillStyle = "#eab30814"
      ctx.fillRect(playhead - gap, 0, gap * 2, h)
      line(playhead, 0, playhead, h, "#fbbf24", 1.5)
      if (roll) {
        for (let i = firstVisible(notes, left - maxDur); i < notes.length && notes[i].at <= right; i++) {
          const n = notes[i]
          const width = Math.max(5, n.dur * ppb - 3)
          const y = ry(n.midi)
          const height = Math.max(3, rh * 0.89)
          ctx.fillStyle = color(i, n.at, n.dur)
          ctx.beginPath()
          ctx.roundRect(x(n.at), y - height / 2, width, height, Math.min(5, height / 3))
          ctx.fill()
          if (width >= 31 && height >= 12)
            text(
              shift ? midiLabel(n.midi + shift, notation) : labels[i],
              x(n.at) + width / 2,
              y + 4,
              (light ? "#ffffff" : "#071222"),
              "bold 11px system-ui"
            )
        }
      }
      for (let k = firstVisible(events, left - 6); k < events.length && events[k].at < right + 0.5; k++) {
        const ev = events[k]
        const cx = x(ev.at)
        const { base, flags, dot } = figure(ev.dur)
        const center = mid(ev.hand)
        if (ev.index == null) {
          text(
            String.fromCodePoint(0xe4e5 - Math.log2(base)),
            cx,
            center - (base >= 4 ? gap : 0),
            (light ? "#556071" : "#bec9db"),
            font
          )
          if (dot) text("\uE1E7", cx + gap, center - gap / 2, ink, font)
          continue
        }
        const note = notes[ev.index]
        const step = staffStep(note.midi + shift, note.hand)
        const y = center - (step * gap) / 2
        const fill = color(ev.index, ev.at, ev.dur)
        const up = step < 0
        for (let l = 6; l <= Math.abs(step); l += 2) {
          const ly = center - (Math.sign(step) * l * gap) / 2
          line(cx - gap, ly, cx + gap, ly, ink)
        }
        if (ev.accidental) text(ev.accidental, cx - gap * 1.17, y, fill, font)
        text(base >= 4 ? "\uE0A2" : base >= 2 ? "\uE0A3" : "\uE0A4", cx, y, fill, font)
        if (base < 4) {
          const sx = cx + (up ? 1 : -1) * gap * 0.54
          const tail = up ? Math.min(y - 3.4 * gap, center) : Math.max(y + 3.4 * gap, center)
          line(sx, y, sx, tail, fill, Math.max(1.2, gap * 0.12))
          if (flags) {
            ctx.textAlign = "left"
            text(
              String.fromCodePoint(0xe240 + 2 * (flags - 1) + (up ? 0 : 1)),
              sx - gap * 0.06,
              tail,
              fill,
              font
            )
            ctx.textAlign = "center"
          }
        }
        if (dot) text("\uE1E7", cx + gap, y - (step % 2 ? 0 : gap / 2), fill, font)
        if (ev.tie) {
          ctx.beginPath()
          ctx.strokeStyle = fill
          ctx.lineWidth = 1.7
          ctx.moveTo(cx + gap * 0.5, y + gap * 0.55)
          ctx.quadraticCurveTo(
            cx + (ppb * ev.dur) / 2,
            y + gap * 1.6,
            x(ev.at + ev.dur) - gap * 0.5,
            y + gap * 0.55
          )
          ctx.stroke()
        }
      }
      ctx.restore()
      for (const hand of hands) {
        const cy = mid(hand)
        for (let i = -2; i <= 2; i++) line(5, cy + i * gap, rail, cy + i * gap, "#718099")
        text(
          hand === "right" ? "\uE050" : "\uE062",
          rail * 0.34,
          cy + (hand === "right" ? gap : -gap),
          ink,
          font
        )
        const unit = Number.isInteger(meter) ? 4 : 8
        for (const [i, digit] of [(meter * unit) / 4, unit].entries()) {
          const glyph = Array.from(String(Math.round(digit)), (n) =>
            String.fromCodePoint(0xe080 + Number(n))
          ).join("")
          text(glyph, rail * 0.77, cy + (i === 0 ? -gap : gap), ink, font)
        }
      }
      if (roll)
        text("ROLL", rail / 2, staffHeight + (h - staffHeight) / 2 + 4, (light ? "#58657b" : "#94a3b8"), "bold 10px system-ui")
      canvas.dataset.beat = pos.toFixed(3)
      canvas.dataset.waiting = String(!!snap?.waiting)
    }
    paint.current = draw
    const observer = new ResizeObserver(([entry]) => {
      w = entry.contentRect.width
      h = entry.contentRect.height
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      draw()
    })
    observer.observe(canvas)
    void document.fonts.load("48px Bravura").then(() => {
      if (alive) draw()
    })
    if (frameRef) frameRef.current = draw
    return () => {
      alive = false
      if (frameRef) frameRef.current = null
      observer.disconnect()
      paint.current = () => {}
    }
  }, [events, game, notes, meter, roll, notation, firstBar, transposition, active, frameRef, light])
  return (
    <canvas
      role="img"
      ref={ref}
      aria-label={roll ? "Partitura e piano roll" : "Partitura"}
      data-score={roll ? "both" : "staff"}
      className={cn("block w-full rounded-xl", className)}
    />
  )
}
