import { useEffect, useEffectEvent, useImperativeHandle, useRef, useState, type Ref } from "react"
import { ArrowRightIcon, CheckIcon, PianoIcon, RotateCcwIcon, SquareIcon, Volume2Icon } from "lucide-react"
import { Link } from "react-router"

import { foundations } from "@/content/foundations"
import { KEY_MAP } from "@/hooks/use-computer-keyboard"
import { synth } from "@/lib/audio/synth"
import { reducedMotion } from "@/lib/motion"
import { formatNote, isBlack, midiLabel, neutralSpelling } from "@/lib/music/notes"

const lesson = foundations[0]
const notes = lesson.music.notes
const noteSeconds = 0.62
const label = (midi: number) => formatNote(neutralSpelling(midi), "solfege")
const keys = Array.from({ length: 36 }, (_, index) => index + 48).filter((midi) => !isBlack(midi))
const shortcuts = new Map(
  Object.entries(KEY_MAP).map(([code, offset]) => [
    60 + offset,
    code.replace("Key", "").replace("Semicolon", ";").replace("Quote", "'"),
  ])
)

export function FirstNotes({ ref }: { ref: Ref<{ play: () => void }> }) {
  const panel = useRef<HTMLElement>(null)
  const [step, setStep] = useState(0)
  const [demo, setDemo] = useState<number | null>(null)
  const [pressed, setPressed] = useState<number>()
  const [retry, setRetry] = useState(false)
  const playing = demo !== null
  const finished = step === notes.length && !playing
  const selected = demo ?? step
  const target = notes[selected]?.midi

  useEffect(() => () => synth.stopScheduled(), [])
  useEffect(() => {
    if (demo === null) return
    const timer = window.setTimeout(() => {
      const next = demo + 1
      setDemo(next < notes.length ? next : null)
    }, noteSeconds * 1000)
    return () => window.clearTimeout(timer)
  }, [demo])
  useEffect(() => {
    if (pressed === undefined) return
    const timer = window.setTimeout(() => setPressed(undefined), 260)
    return () => window.clearTimeout(timer)
  }, [pressed])

  function reset() {
    synth.stopScheduled()
    setDemo(null)
    setStep(0)
    setRetry(false)
    setPressed(undefined)
  }
  function play() {
    reset()
    synth.schedule(notes.map(({ midi }, i) => ({ midi, at: i * noteSeconds, dur: 0.49 })))
    setDemo(0)
  }
  useImperativeHandle(ref, () => ({
    play() {
      panel.current?.scrollIntoView({ block: "center", behavior: reducedMotion() ? "instant" : "smooth" })
      panel.current?.focus({ preventScroll: true })
      play()
    },
  }))

  function strike(midi: number) {
    if (playing) reset()
    synth.schedule([{ midi, at: 0, dur: 0.55 }], synth.now())
    setPressed(midi)
    if (finished) return
    const correct = midi === notes[step].midi
    setRetry(!correct)
    if (correct) setStep(step + 1)
  }
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.defaultPrevented) return
    const offset = KEY_MAP[event.code]
    const bounds = panel.current?.getBoundingClientRect()
    if (offset === undefined || !bounds || bounds.bottom < 0 || bounds.top > innerHeight) return
    event.preventDefault()
    strike(60 + offset)
  })
  useEffect(() => {
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  function key(midi: number) {
    const hotkey = shortcuts.get(midi)
    return (
      <button
        aria-label={midiLabel(midi, "solfege")}
        aria-keyshortcuts={hotkey}
        title={midiLabel(midi, "solfege") + (hotkey ? " · " + hotkey : "")}
        className={isBlack(midi) ? "ebony" : "ivory"}
        data-lit={midi === target}
        data-pressed={midi === pressed}
        onPointerDown={(e) => {
          if (e.button === 0) strike(midi)
        }}
        onClick={(e) => {
          if (e.detail === 0) strike(midi)
        }}
      >
        {!isBlack(midi) && label(midi)}
      </button>
    )
  }
  return (
    <section
      ref={panel}
      tabIndex={-1}
      id="piano"
      aria-label="Experimente o piano"
      className="first-notes outline-none"
    >
      <div className="demo-toolbar">
        <div className="flex items-center gap-2 sm:gap-3" aria-live="polite">
          <PianoIcon className="size-5 text-[#ffbc25]" strokeWidth={1.7} />
          {finished ? (
            <Link
              to={"/licao/" + lesson.id}
              className="inline-flex items-center gap-2 text-[#ffca58] hover:underline"
            >
              Ir para a primeira aula <ArrowRightIcon className="size-4" />
            </Link>
          ) : (
            <span>
              {playing
                ? "Ouça a sequência"
                : retry
                  ? "Tente de novo com " + label(target)
                  : "Toque a tecla iluminada"}
              <span className="sr-only">
                . {label(target)}, nota {selected + 1} de {notes.length}.
              </span>
            </span>
          )}
          {!playing && !finished && <kbd title="Atalho no teclado do computador">{shortcuts.get(target)}</kbd>}
        </div>
        <ol className="demo-steps" aria-label="Sequência">
          {notes.map(({ midi }, index) => (
            <li key={index} data-done={index < step} aria-current={index === selected ? "step" : undefined}>
              {index < step ? <CheckIcon className="size-4" aria-label="Acertou" /> : label(midi)}
            </li>
          ))}
        </ol>
        <div className="flex items-center justify-end gap-2 sm:gap-4">
          <button
            className="inline-flex items-center gap-2"
            onClick={playing ? reset : play}
            aria-label={playing ? "Parar exemplo" : "Ouvir exemplo"}
          >
            {playing ? <SquareIcon className="size-4" /> : <Volume2Icon className="size-[18px]" />}
            <span className="hidden sm:inline">{playing ? "Parar" : "Ouvir"}</span>
          </button>
          <span className="h-4 w-px bg-white/15" />
          <button aria-label="Recomeçar" title="Recomeçar" onClick={reset}>
            <RotateCcwIcon className="size-4" />
          </button>
        </div>
      </div>
      <div className="demo-keys">
        {keys.map((midi) => (
          <div key={midi} className={midi < 60 || midi > 72 ? "hidden sm:block" : ""}>
            {key(midi)}
            {isBlack(midi + 1) && (
              <span className={midi === 72 ? "hidden sm:block" : ""}>{key(midi + 1)}</span>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}
