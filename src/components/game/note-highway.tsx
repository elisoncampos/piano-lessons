import { useEffect, useRef, type RefObject } from "react"

import { cn } from "@/lib/utils"
import type { Fx, GameNote, SongGame } from "@/lib/game/song-game"
import { formatNote, isBlack, mod12, neutralSpelling, type Notation } from "@/lib/music/notes"

/**
 * The notes falling onto the keyboard. Each note drops in the lane of its key
 * on the dock below and reaches the bottom edge when it's time to play it.
 *
 * Drawn on a canvas, every frame; this component also drives the game clock
 * (game.tick), so the picture and the judging never disagree about "now".
 */

interface KeyBox {
  x: number
  w: number
  black: boolean
}

const HAND = {
  right: { white: "#38bdf8", black: "#0ea5e9", text: "#082f49" },
  left: { white: "#fb923c", black: "#f97316", text: "#431407" },
} as const
const OTHER = "rgba(161,161,170,0.28)"
const FX_COLOR: Record<Fx["kind"], string> = {
  perfect: "251,191,36",
  good: "56,189,248",
  hit: "52,211,153",
  miss: "244,63,94",
  wrong: "244,63,94",
}
const FX_MS = 650

/** Where each key of the dock is, in the canvas's coordinates. */
function measureKeys(canvas: HTMLCanvasElement) {
  const map = new Map<number, KeyBox>()
  const host = document.querySelector("[data-dock-piano]")
  if (!host) return map
  const left = canvas.getBoundingClientRect().left
  host.querySelectorAll<HTMLElement>("[data-midi]").forEach((el) => {
    const m = Number(el.dataset.midi)
    const r = el.getBoundingClientRect()
    map.set(m, { x: r.left - left, w: r.width, black: isBlack(m) })
  })
  return map
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, rr)
}

export function NoteHighway({
  game,
  notation,
  scoreFrame,
  className,
}: {
  game: SongGame
  notation: Notation
  scoreFrame?: RefObject<(() => void) | null>
  className?: string
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return

    let keys = new Map<number, KeyBox>()
    let size = { w: 0, h: 0, dpr: 1 }
    let dirty = true
    let remeasure = true
    const labels = new Map<number, string>()
    const label = (m: number) => {
      let s = labels.get(m)
      if (s == null) {
        s = formatNote(neutralSpelling(mod12(m)), notation)
        labels.set(m, s)
      }
      return s
    }

    const resize = () => {
      const r = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      size = { w: r.width, h: r.height, dpr }
      // Changing the backing size clears the bitmap. Do it in draw so a resize
      // during the staff animation never leaves a blank frame above the keys.
      remeasure = true
      dirty = true
    }
    resize()

    // the keys move when the window, the dock or its zoom change, or when the piano scrolls sideways
    const host = document.querySelector("[data-dock-piano]")
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    if (host) ro.observe(host)
    const mo = new MutationObserver(() => (remeasure = dirty = true))
    if (host) mo.observe(host, { childList: true, subtree: true })
    const onScroll = () => (remeasure = dirty = true)
    host?.addEventListener("scroll", onScroll, { capture: true, passive: true })

    let lastPos = NaN
    let raf = 0

    const draw = (now: number) => {
      const { w: W, h: H, dpr } = size
      if (canvas.width !== Math.round(W * dpr)) canvas.width = Math.round(W * dpr)
      if (canvas.height !== Math.round(H * dpr)) canvas.height = Math.round(H * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)
      if (!W || !H) return

      const pos = game.pos
      const win = game.windowBeats
      const pxb = H / win
      const y = (beat: number) => H - (beat - pos) * pxb
      const shift = game.shift

      // lanes: black keys a little darker, a line at every C (and a fainter one at F)
      for (const [m, k] of keys) {
        if (k.black) {
          ctx.fillStyle = "rgba(0,0,0,0.22)"
          ctx.fillRect(k.x, 0, k.w, H)
        } else if (mod12(m) === 0 || mod12(m) === 5) {
          ctx.fillStyle = mod12(m) === 0 ? "rgba(255,255,255,0.09)" : "rgba(255,255,255,0.04)"
          ctx.fillRect(Math.round(k.x), 0, 1, H)
        }
      }

      // beats and bars
      ctx.font = "500 11px ui-sans-serif, system-ui, sans-serif"
      ctx.textBaseline = "bottom"
      for (let b = Math.ceil(pos); b <= pos + win; b++) {
        const yy = Math.round(y(b)) + 0.5
        const bar = ((b % game.meter) + game.meter) % game.meter === 0
        ctx.fillStyle = bar ? "rgba(255,255,255,0.13)" : "rgba(255,255,255,0.045)"
        ctx.fillRect(0, yy, W, 1)
        if (bar && b >= 0) {
          ctx.fillStyle = "rgba(255,255,255,0.32)"
          ctx.fillText(String(b / game.meter + 1), 8, yy - 3)
        }
      }

      // notes
      const waiting = game.getSnapshot().waiting
      const pulse = 0.75 + 0.25 * Math.sin(now / 160)
      const from = game.firstFrom(pos - game.maxDur - 0.01)
      for (let i = from; i < game.notes.length; i++) {
        const n: GameNote = game.notes[i]
        if (n.at > pos + win) break
        if (n.at + n.dur < pos - 0.01) continue
        const k = keys.get(n.midi + shift)
        if (!k) continue
        const top = y(n.at + n.dur)
        const bottom = y(n.at)
        const inset = k.black || k.w < 20 ? 1 : 2
        const x = k.x + inset
        const w = Math.max(4, k.w - inset * 2)
        const h = Math.max(6, bottom - top - 2)
        const yTop = bottom - h - 1

        let fill: string
        let alpha = 1
        if (!n.mine) fill = OTHER
        else {
          const c = HAND[n.hand]
          fill = k.black ? c.black : c.white
          if (n.result === "miss") {
            fill = "#f43f5e"
            alpha = 0.35
          } else if (n.result === "skip") alpha = 0.25
          else if (waiting && n.step === game.getSnapshot().stepIndex && !n.result) alpha = pulse
        }
        ctx.globalAlpha = alpha
        ctx.fillStyle = fill
        roundRect(ctx, x, yTop, w, h, 5)
        ctx.fill()

        if (n.mine && (n.result === "perfect" || n.result === "good")) {
          // played: a bright rim
          ctx.strokeStyle = "rgba(255,255,255,0.85)"
          ctx.lineWidth = 1.5
          roundRect(ctx, x + 0.75, yTop + 0.75, w - 1.5, h - 1.5, 4)
          ctx.stroke()
        } else if (n.mine && !n.result) {
          // a soft highlight on top, so the notes read as keys falling
          ctx.fillStyle = "rgba(255,255,255,0.22)"
          ctx.fillRect(x + 2, yTop + 1, w - 4, Math.min(3, h / 4))
        }

        if (n.mine && w >= 13 && h >= 16) {
          const c = HAND[n.hand]
          ctx.fillStyle = n.result === "miss" ? "#fff1f2" : c.text
          ctx.textAlign = "center"
          ctx.textBaseline = "alphabetic"
          ctx.font = `600 ${Math.min(12, Math.max(9, w * 0.42))}px ui-sans-serif, system-ui, sans-serif`
          const yy = Math.min(bottom - 5, H - 5)
          if (yy - yTop > 12) ctx.fillText(label(n.midi + shift), x + w / 2, yy)
          if (n.finger && h >= 38 && w >= 15 && yy - 26 > yTop + 6) {
            ctx.fillStyle = "rgba(255,255,255,0.88)"
            ctx.beginPath()
            ctx.arc(x + w / 2, yy - 22, 7, 0, Math.PI * 2)
            ctx.fill()
            ctx.fillStyle = "#18181b"
            ctx.font = "700 10px ui-sans-serif, system-ui, sans-serif"
            ctx.fillText(String(n.finger), x + w / 2, yy - 18.5)
          }
          ctx.textAlign = "start"
        }
      }
      ctx.globalAlpha = 1

      // the line: where the notes meet the keys
      const glow = ctx.createLinearGradient(0, H - 28, 0, H)
      glow.addColorStop(0, "rgba(167,139,250,0)")
      glow.addColorStop(1, waiting ? `rgba(167,139,250,${0.2 + 0.12 * pulse})` : "rgba(167,139,250,0.16)")
      ctx.fillStyle = glow
      ctx.fillRect(0, H - 28, W, 28)
      ctx.fillStyle = "rgba(196,181,253,0.7)"
      ctx.fillRect(0, H - 2, W, 2)

      // hits and misses
      for (const f of game.fx) {
        const age = now - f.t
        if (age < 0 || age > FX_MS) continue
        const k = keys.get(f.midi)
        if (!k) continue
        const t = age / FX_MS
        const cx = k.x + k.w / 2
        const rgb = FX_COLOR[f.kind]
        const r = k.w * (0.8 + t * 1.4)
        const g = ctx.createRadialGradient(cx, H, 0, cx, H, r)
        g.addColorStop(0, `rgba(${rgb},${0.75 * (1 - t)})`)
        g.addColorStop(1, `rgba(${rgb},0)`)
        ctx.fillStyle = g
        ctx.fillRect(cx - r, H - r, r * 2, r)
        if (f.kind !== "miss" && f.kind !== "wrong") {
          // a hit: a beam of light shoots up the lane and fades
          const ease = 1 - (1 - t) ** 3
          const bh = Math.min(H * 0.45, 70 + 150 * ease)
          const beam = ctx.createLinearGradient(0, H, 0, H - bh)
          beam.addColorStop(0, `rgba(${rgb},${0.55 * (1 - t)})`)
          beam.addColorStop(1, `rgba(${rgb},0)`)
          ctx.fillStyle = beam
          ctx.fillRect(k.x + 1, H - bh, Math.max(2, k.w - 2), bh)
        }
      }
    }

    const frame = (now: number) => {
      game.tick(now)
      if (remeasure) {
        keys = measureKeys(canvas)
        remeasure = false
      }
      const effects = game.fx.some((f) => now - f.t < FX_MS)
      if (dirty || game.playing || effects || game.pos !== lastPos) {
        draw(now)
        scoreFrame?.current?.()
        dirty = false
        lastPos = game.pos
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      mo.disconnect()
      host?.removeEventListener("scroll", onScroll, { capture: true })
    }
  }, [game, notation, scoreFrame])

  return (
    <canvas
      ref={canvasRef}
      data-note-highway=""
      aria-hidden
      className={cn("absolute inset-0 size-full [mask-image:linear-gradient(to_bottom,transparent,black_56px)]", className)}
    />
  )
}
