import { useTheme } from "@/components/theme-provider"
import { useMessages, useT } from "@/i18n"
import { useEffect, useRef, useState } from "react"
import { Pause, Play } from "lucide-react"
import { Piano } from "@/components/piano/piano"
import { ScoreRoll } from "@/components/music/score-roll"
import { foundations } from "@/content/foundations"
import { ODE } from "@/content/pieces"
import { chordTutor, melodyTutor } from "@/lib/music/tutor"
import { formatNote, neutralSpelling } from "@/lib/music/notes"
import { useSettings } from "@/store/settings"
import { reducedMotion } from "@/lib/motion"

const exercise = foundations[0].music
const chords = [
  [60, 64, 67],
  [57, 60, 64],
  [53, 57, 60],
  [55, 59, 62],
]

// The metronome stops when the scene leaves the viewport.
function usePreview(period: number, steps: number) {
  const ref = useRef<HTMLDivElement>(null)
  const m = useMessages()
  const [playing, setPlaying] = useState(() => !reducedMotion())
  const [step, setStep] = useState(0)
  useEffect(() => {
    if (!playing) return
    let timer: number | undefined
    const observer = new IntersectionObserver(([entry]) => {
      clearInterval(timer)
      if (entry.isIntersecting) timer = window.setInterval(() => setStep((s) => (s + 1) % steps), period)
    })
    observer.observe(ref.current!)
    return () => {
      observer.disconnect()
      clearInterval(timer)
    }
  }, [period, steps, playing])
  const control = (
    <button
      className="preview-control"
      aria-label={playing ? m.landing.pauseDemo : m.landing.playDemo}
      onClick={() => setPlaying(!playing)}
    >
      {playing ? <Pause /> : <Play />}
    </button>
  )
  return { ref, step, control }
}

export function HandScene({ harmony = false }: { harmony?: boolean }) {
  const { ref, step, control } = usePreview(
    harmony ? 2400 : 990,
    harmony ? chords.length : exercise.notes.length
  )
  const notation = useSettings((s) => s.notation)
  const m = useMessages()
  const t = useT()
  const fingers = ["", m.landing.fingerThumb, m.landing.fingerIndex, m.landing.fingerMiddle, m.landing.fingerRing, m.landing.fingerPinky]
  const label = (midi: number) => formatNote(neutralSpelling(midi), notation)
  const note = exercise.notes[step % exercise.notes.length]
  const notes = harmony ? chords[step] : [note.midi]
  return (
    <div className="practice-view" ref={ref}>
      <div className="scene-bar">
        {harmony ? m.landing.chordsRight : m.landing.teacherRight}
        {control}
      </div>
      <div className="changing-note" key={step}>
        <strong>
          {label(notes[0])}
          {harmony && step === 1 ? "m" : ""}
        </strong>
        <span>
          {harmony
            ? notes.map(label).join("  ·  ")
            : t("landing.fingerLabel", { name: fingers[note.finger ?? 0], n: note.finger ?? 0 })}
        </span>
      </div>
      <Piano
        start={harmony ? 50 : 55}
        end={harmony ? 72 : 74}
        height={152}
        minKeyWidth={0}
        interactive={false}
        labels="all"
        notation={notation}
        held={notes}
        tutor={harmony ? chordTutor(notes) : melodyTutor([note], 0, true)}
      />
    </div>
  )
}

const treble = ODE.notes.filter((n) => n.hand === "right")
export function ReadingScene() {
  const { theme } = useTheme()
  const { ref, step, control } = usePreview(40, 400)
  const m = useMessages()
  return (
    <div className="reading-view" ref={ref}>
      <div className="scene-bar">
        {m.landing.odeTreble}
        {control}
      </div>
      <ScoreRoll
        light={theme === "light"}
        notes={treble}
        beat={step / 25}
        meter={ODE.meter}
        roll
        className="h-60 md:h-80"
      />
    </div>
  )
}
