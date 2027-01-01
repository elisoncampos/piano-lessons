import { track } from "@/lib/analytics"
import { useTheme } from "@/components/theme-provider"
import { useMessages } from "@/i18n"
import { memo, useEffect, useRef, useState } from "react"
import { useSettings } from "@/store/settings"
import { Music2, Pause, Play } from "lucide-react"
import { localizePiece } from "@/content/catalog"
import { useLocale } from "@/i18n"
import { ODE } from "@/content/pieces"
import { Piano } from "@/components/piano/piano"
import { ScoreRoll } from "@/components/music/score-roll"
import { melodyTutor } from "@/lib/music/tutor"
import { pieceLength } from "@/lib/music/melody"
import { formatNote, isBlack, neutralSpelling } from "@/lib/music/notes"
import { reducedMotion } from "@/lib/motion"

const { notes, meter, bpm } = ODE
const length = pieceLength(notes)
const whites = Array.from({ length: 36 }, (_, i) => 41 + i).filter((m) => !isBlack(m))

const starts = [...new Set(notes.map((n) => n.at))]

const Keyboard = memo(function Keyboard({ at }: { at: number }) {
  const held = notes.filter((n) => n.at <= at && n.at + n.dur > at)
  return (
    <Piano
      start={whites[0]}
      end={whites.at(-1)!}
      height={155}
      minKeyWidth={0}
      interactive={false}
      labels="c"
      notation={useSettings((s) => s.notation)}
      tutor={melodyTutor(held, 0, true)}
      held={held.map((n) => n.midi)}
    />
  )
})

// Keep the staff, keyboard and falling notes on the same clock, including after a pause.
export function Performance() {
  const { theme } = useTheme()
  const notation = useSettings((s) => s.notation)
  const m = useMessages()
  const locale = useLocale()
  const piece = localizePiece(ODE, locale)
  const host = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  const [playing, setPlaying] = useState(() => !reducedMotion())
  const [sheet, setSheet] = useState(false)
  const [beat, setBeat] = useState(2.25)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    observer.observe(host.current!)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (!visible || !playing) return
    let previous = performance.now()
    let frame = 0
    function tick(now: number) {
      if (now - previous < 15) {
        frame = requestAnimationFrame(tick)
        return
      }
      const elapsed = Math.min(100, now - previous)
      previous = now
      setBeat((b) => (b + (elapsed * bpm) / 60000) % length)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [visible, playing])
  const at = starts.findLast((t) => t <= beat) ?? 0
  return (
    <div ref={host} className="performance" role="group" aria-label={m.landing.demoLabel}>
      <div className="performance-tools">
        <button
          className="transport"
          aria-label={playing ? m.landing.pauseDemo : m.landing.playDemo}
          onClick={() => {
            track({ name: "demo_control", action: playing ? "pause" : "play" })
            setPlaying(!playing)
          }}
        >
          {playing ? <Pause /> : <Play />}
        </button>
        <div>
          <strong>{piece.title}</strong>
          <small>Beethoven</small>
        </div>
        <div className="timeline" aria-hidden>
          <i style={{ transform: "scaleX(" + beat / length + ")" }} />
        </div>
        <span className="tempo">{bpm} bpm</span>
        <button className="score-toggle" aria-pressed={sheet} onClick={() => setSheet(!sheet)}>
          <Music2 /> {m.landing.sheetMusic}
        </button>
      </div>
      {sheet && (
        <ScoreRoll light={theme === "light"} notes={notes} meter={meter} beat={beat} roll className="h-52" />
      )}
      <div className="waterfall" aria-hidden style={{ backgroundSize: 100 / whites.length + "% 100%" }}>
        {notes.map(({ at, dur, midi, hand }, i) => {
          const distance = (at + dur <= beat ? at + length : at) - beat
          if (distance > 6) return null
          return (
            <span
              key={i}
              data-hand={hand}
              style={{
                left: (100 * whites.indexOf(midi)) / whites.length + "%",
                width: 100 / whites.length + "%",
                bottom: (distance * 100) / 6 + "%",
                height: (dur * 100) / 6 + "%",
              }}
            >
              {formatNote(neutralSpelling(midi), notation)}
            </span>
          )
        })}
      </div>
      <Keyboard at={at} />
    </div>
  )
}
