import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  CircleHelpIcon,
  EarIcon,
  EyeOffIcon,
  GraduationCapIcon,
  LightbulbIcon,
  PlayIcon,
  Repeat2Icon,
  RotateCcwIcon,
  SquareIcon,
} from "lucide-react"
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { ScoreRoll } from "@/components/music/score-roll"
import { useMelodyJudge } from "@/hooks/use-melody-judge"
import { usePiecePlayer } from "@/hooks/use-piece-player"
import { focusRangeFor } from "@/lib/music/melody"
import { assess, observe, type Observation, type Report } from "@/lib/teacher/assessment"
import { clip, type Course, type Skill } from "@/lib/teacher/course"
import { keyboardGuide } from "@/lib/teacher/guide"
import { LEVELS, phases, reviewWindow, type Daily, type Profile, type Task } from "@/lib/teacher/plan"
import { runtimeLocale } from "@/i18n/runtime"
import { cn } from "@/lib/utils"
import { useFocusKeyboard, useKeyboardDisplay } from "@/store/keyboard-view"
import { useSettings, keyboardRange } from "@/store/settings"
import { useTeacher } from "@/store/teacher"
import { Button } from "@/components/ui/button"
import { feedback, handLabel, noteLabel, windowLabel } from "./labels"
import { CameraSetup } from "./vision/camera-setup"
import { CameraControls, FingerReport, LiveFeedback } from "./vision/feedback"
import { useCamera, type Camera } from "./vision/use-camera"
import { useFingerFeedback } from "./vision/use-finger-feedback"
import type { Sample } from "@/lib/vision/analysis"

interface Props {
  course: Course
  task: Task
  profile: Profile
  daily: Daily
  start: (task: Task) => void
  next?: Task
  exit: () => void
  lesson?: {
    reading: boolean
    caption: string
    prompt: string
    hint: string
    onComplete: (report: Report) => void
    actions: (report: Report) => ReactNode
    teach?: () => void
  }
}
const help = [
  "Siga a mão e toque as teclas iluminadas.",
  "Observe a posição da mão no teclado.",
  "Siga os números. O polegar é 1 e o mindinho é 5.",
  "Encontre no teclado as notas da sequência.",
  "Toque o trecho de memória. Peça uma dica se precisar.",
]

const instruction: Record<Skill, string> = {
  crossing: "Prepare o polegar antes da mudança de posição. Mantenha o pulso da música.",
  rhythm: "Conte os tempos em voz baixa. Respeite a duração de cada nota.",
  notes: "Localize a próxima tecla antes de soltar a anterior.",
  hands: "Prepare as duas mãos e mantenha o mesmo andamento ao alternar entre elas.",
  chord: "Prepare os dedos sobre as teclas e pressione as notas do bloco juntas.",
  memory: "Toque o trecho de memória. Peça uma dica se precisar.",
  full: "Comece num andamento que consiga manter até o fim.",
}

function clock(seconds: number) {
  return Math.floor(seconds / 60) + " min " + String(seconds % 60).padStart(2, "0") + " s"
}

export function Studio({ take, ...props }: Props & { take: number }) {
  const camera = useCamera()
  return (
    <>
      <Attempt key={take} {...props} camera={camera} />
      {camera.editing && <CameraSetup camera={camera} />}
    </>
  )
}

function Attempt({ camera, ...props }: Props & { camera: Camera }) {
  const { course, task, daily, exit, start, lesson } = props
  const { notation, keyboardSize, handTutor } = useSettings()
  const [level, setLevel] = useState(task.level)
  const [speed, setSpeed] = useState(
    task.phase === 2 || task.kind === "review" || task.kind === "fingering-review"
      ? 0.5
      : 0.75
  )
  const [report, setReport] = useState<Report | null>(null)
  const [used, setUsed] = useState(task.level)
  const [asked, setAsked] = useState(false)
  const [hinted, setHinted] = useState(false)
  const player = usePiecePlayer()
  const steps = useMemo(() => clip(course, task), [course, task])
  const notes = useMemo(() => steps.flatMap((s) => s.notes), [steps])
  const offsets = useMemo(() => {
    if (lesson?.reading) return [0]
    const [lo, hi] = keyboardRange(keyboardSize)
    return Array.from({ length: 15 }, (_, i) => (i - 7) * 12).filter((o) =>
      notes.every((n) => n.midi + o >= lo && n.midi + o <= hi)
    )
  }, [keyboardSize, notes, lesson?.reading])
  const trace = useRef<Observation[]>([])
  const { capture, samples } = useFingerFeedback(camera, task.from)
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    if (report || camera.editing) return
    const timer = window.setInterval(() => {
      if (!document.hidden) setSeconds((s) => s + 1)
    }, 1000)
    const markBreak = () => {
      const last = trace.current.at(-1)
      if (last && document.hidden) last.interrupted = true
    }
    document.addEventListener("visibilitychange", markBreak)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", markBreak)
    }
  }, [report, camera.editing])
  const judge = useMelodyJudge(steps, {
    enabled: !player.playing && !report && !camera.editing,
    offsets,
    onMatch: capture,
    onAttack: (index, time, wrong, separated) => {
      observe(trace.current, index, time, wrong)
      if (separated) trace.current[index].separated = true
    },
    onComplete: (_, shift) => {
      const result = assess(course, task, trace.current, used, asked, shift)
      setReport(result)
      useTeacher.getState().save(course.goal, course.title, course.steps.length, task, result, seconds)
      lesson?.onComplete(result)
    },
  })
  const offset = judge.offset ?? (task.offset && offsets.includes(task.offset) ? task.offset : 0)
  const [lo, hi] = useMemo(() => focusRangeFor(notes), [notes])
  useFocusKeyboard(Math.min(lo, lo + offset), Math.max(hi, hi + offset))
  const beat = player.beat
  const index = beat == null ? judge.index : steps.findLastIndex((s) => s.at <= beat)
  const showing = player.playing ? 1 : level
  const view = useMemo(
    () => ({
      ...keyboardGuide(course, steps, index, showing, offset, judge.got, notation, player.playing),
      hideLabels: task.lesson && showing === 5,
    }),
    [course, steps, index, showing, offset, judge.got, notation, player.playing, task.lesson]
  )
  useKeyboardDisplay(view)
  const changeLevel = (value: number) => {
    if (value < level) {
      setAsked(true)
      const last = trace.current.at(-1)
      if (last) last.interrupted = true
    }
    setLevel(value)
    setUsed((n) => Math.min(n, value))
  }
  const demonstrate = () => {
    if (player.playing) return player.stop()
    if (!report) {
      setAsked(true)
      setUsed(1)
      // The demonstration interrupts the rhythm, so start a fresh timing sample.
      const last = trace.current.at(-1)
      if (last) last.interrupted = true
    }
    player.play(notes, { bpm: course.bpm, speed, offset })
  }
  const step = steps[index]
  const from = Math.max(0, Math.min(index - 1, steps.length - 5))
  const phase = task.phase
  const wrong = judge.wrong
  const repeated = judge.errors >= 2 && wrong != null
  const reading = lesson?.reading
  const showStaff =
    reading ||
    (course.goal.kind === "song" && !course.goal.id.startsWith("aula-") && showing === 1)
  const live = !!camera.calibration && !player.playing && !report
  return (
    <div
      className={cn(
        "page-enter mx-auto flex min-h-full flex-col gap-3 px-4 py-3 sm:px-7",
        live
          ? "max-w-[1180px]"
          : showStaff
            ? "max-w-4xl gap-2 py-2"
            : "max-w-4xl [@media(min-height:860px)]:gap-5 [@media(min-height:860px)]:py-5"
      )}
    >
      <header className="flex items-center justify-between gap-3">
        <Button onClick={exit} variant="ghost">
          <ArrowLeftIcon /> Meu Professor
        </Button>
        <span className="min-w-0 truncate text-sm font-medium max-sm:hidden">
          {course.title} · {handLabel[course.hands]}
        </span>
        <CameraControls
          camera={camera}
          disabled={player.playing}
          open={() => {
            const last = trace.current.at(-1)
            if (last) last.interrupted = true
            camera.open()
          }}
        />
      </header>
      <div
        className={cn(
          "flex flex-1 flex-col justify-center gap-3",
          live
            ? "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(16rem,.48fr)] lg:content-center lg:gap-x-5"
            : showStaff
              ? "gap-2"
              : "[@media(min-height:860px)]:gap-5"
        )}
      >
        <div className="text-center">
          <p className="mb-1 text-sm font-medium text-muted-foreground">
            {phase != null && "Etapa " + (phase + 1) + " de " + phases.length + " · "}
            <span className="whitespace-nowrap">{lesson?.caption ?? windowLabel(course, task)}</span>
            {phase != null && !report && (
              <span className="whitespace-nowrap tabular-nums max-sm:block">
                <span className="max-sm:hidden"> · </span>
                {clock((daily.seconds?.[phase] ?? 0) + seconds)} de {phases[phase].minutes} min sugeridos
              </span>
            )}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {player.playing
              ? "Demonstração"
              : report
                ? "Como você tocou"
                : task.title.replace(/^Teste inicial · /, "")}
          </h1>
          {lesson && !report && !player.playing && (
            <p className="mx-auto mt-2 max-w-2xl text-sm leading-snug text-muted-foreground sm:text-base">
              {lesson.prompt}
            </p>
          )}
        </div>
        {report && !player.playing ? (
          <Result {...props} samples={samples} report={report} demonstrate={demonstrate} />
        ) : (
          <>
            <section className="space-y-2 rounded-2xl border bg-card p-3 shadow-xs sm:p-4">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 font-medium">
                  <GraduationCapIcon className="size-5 text-amber-500" />
                  {player.playing
                    ? "Observe e escute"
                    : step?.notes.length > 1
                      ? "Toque as notas juntas"
                      : showing === 5
                        ? "Sem pistas"
                        : "Sua vez"}
                </span>
                <span className="text-muted-foreground tabular-nums">
                  Passo {index + 1} de {steps.length}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-amber-400 transition-[width]"
                  style={{ width: (100 * (index + (player.playing ? 1 : 0))) / steps.length + "%" }}
                />
              </div>
              {showStaff && (
                <ScoreRoll
                  notes={notes}
                  meter={course.meter}
                  beat={player.beat ?? step?.at ?? 0}
                  roll={showing !== 5}
                  shift={offset}
                  className={course.hands === "both" ? "h-48 sm:h-52" : "h-32 sm:h-40"}
                />
              )}
              {!showStaff && (
                <div
                  className="flex min-h-20 items-stretch justify-center gap-1.5 sm:gap-3 [@media(min-height:860px)]:min-h-24"
                  data-guidance={showing}
                >
                  {showing === 5 ? (
                    <div className="flex flex-col items-center justify-center gap-2">
                      <EyeOffIcon className="size-7 text-muted-foreground" />
                      <span className="text-xl font-medium">
                        {lesson ? "Toque sem as teclas acesas" : "Toque de memória"}
                      </span>
                    </div>
                  ) : (
                    steps.slice(from, from + 5).map((s, j) => {
                      const current = from + j === index
                      const played = from + j < index
                      return (
                        <div
                          key={j + from}
                          aria-current={current ? "step" : undefined}
                          className={cn(
                            "flex max-w-32 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl bg-muted/65 px-1 py-2 text-center",
                            played && "text-muted-foreground/65",
                            current && "bg-amber-400 text-amber-950 shadow-sm"
                          )}
                        >
                          {s.notes.map((n, k) => (
                            <div
                              key={k}
                              className={cn(
                                "flex flex-col items-center gap-1",
                                s.notes.length > 1 && "sm:flex-row sm:gap-2"
                              )}
                            >
                              {showing === 1 || showing === 4 ? (
                                <strong className="text-lg font-semibold tracking-tight sm:text-2xl">
                                  {noteLabel(course, n.midi + offset, notation)}
                                </strong>
                              ) : null}
                              {showing <= 3 && (
                                <span
                                  className={cn(
                                    "grid size-6 place-items-center rounded-full text-sm font-semibold text-zinc-950",
                                    n.hand === "left" ? "bg-orange-300" : "bg-sky-300",
                                    showing !== 1 && "size-9 text-xl"
                                  )}
                                >
                                  {judge.got.includes(n.midi) && current && !player.playing ? (
                                    <CheckIcon className="size-4" />
                                  ) : (
                                    (n.finger ?? "·")
                                  )}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )
                    })
                  )}
                </div>
              )}
              <p
                aria-live="polite"
                className={cn(
                  "text-center text-sm sm:text-base",
                  wrong != null && !player.playing && "text-rose-600 dark:text-rose-300"
                )}
              >
                {player.playing
                  ? "Escute primeiro. Quando a demonstração acabar, é sua vez."
                  : wrong != null
                    ? "Você tocou " +
                      noteLabel(course, wrong, notation) +
                      ". " +
                      (reading && step?.notes.some((n) => (n.midi - wrong) % 12 === 0)
                        ? "É a nota certa em outra oitava. Use Z para descer ou X para subir no computador."
                        : repeated
                          ? "Peça uma dica ou ouça o trecho devagar."
                          : "Tente outra tecla.")
                    : reading && showing === 5
                      ? "Leia a nota na linha dourada. A pauta espera por você."
                      : lesson && showing === 1
                        ? step?.notes.length > 1
                          ? "Toque as teclas acesas juntas. Os números indicam os dedos."
                          : "Toque a tecla acesa. O número indica o dedo."
                        : showing === 5 && used < 5
                          ? "Esta tentativa já teve ajuda. Recomece neste nível para testar sua memória."
                          : showing === 2 && !handTutor
                            ? (runtimeLocale() === "en"
                                ? "Turn on the 3D hand guide on the keyboard, or follow the numbers."
                                : "Ative o Tutor 3D no teclado ou siga os números.")
                            : task.focus && showing !== 5
                              ? instruction[task.focus]
                              : help[showing - 1]}
              </p>
              {lesson && hinted && !player.playing && (
                <p role="status" className="rounded-xl bg-amber-500/10 px-4 py-3 text-center text-sm">
                  {lesson.hint}
                </p>
              )}
            </section>
            {!player.playing && (
              <LiveFeedback camera={camera} course={course} samples={samples} memory={showing === 5} />
            )}
            {!lesson && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <div
                  role="group"
                  aria-label="Nível de ajuda"
                  className="inline-flex items-center gap-1 rounded-xl bg-muted p-1"
                >
                  {LEVELS.map((label, i) => (
                    <button
                      key={label}
                      disabled={player.playing}
                      title={label}
                      aria-pressed={level === i + 1}
                      aria-label={"Nível " + (i + 1) + " · " + label}
                      onClick={() => changeLevel(i + 1)}
                      className="flex min-h-8 min-w-8 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-medium text-muted-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm"
                    >
                      {i + 1}
                      {level === i + 1 && <span>{label}</span>}
                    </button>
                  ))}
                </div>
                {level > 1 && (
                  <Button
                    variant={repeated ? "default" : "outline"}
                    disabled={player.playing}
                    onClick={() => changeLevel(level - 1)}
                  >
                    <LightbulbIcon /> Pedir dica
                  </Button>
                )}
              </div>
            )}
          </>
        )}
        {!report || player.playing ? (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {lesson && !player.playing && level === 5 && (
              <Button
                size="lg"
                variant="outline"
                onClick={() => {
                  if (hinted) return changeLevel(1)
                  setAsked(true)
                  setHinted(true)
                  const last = trace.current.at(-1)
                  if (last) last.interrupted = true
                }}
              >
                <LightbulbIcon /> {hinted ? "Mostrar as teclas" : "Pedir dica"}
              </Button>
            )}
            {lesson?.teach && !player.playing && (
              <Button size="lg" variant="ghost" onClick={lesson.teach}>
                Quero aprender isso
              </Button>
            )}
            <Button size="lg" variant={repeated ? "default" : "outline"} onClick={demonstrate}>
              {player.playing ? (
                <>
                  <SquareIcon /> Parar demonstração
                </>
              ) : (
                <>
                  <PlayIcon /> Ver demonstração
                </>
              )}
            </Button>
            <select
              className="h-9 rounded-lg border bg-background px-2 text-sm"
              aria-label="Velocidade da demonstração"
              value={speed}
              disabled={player.playing}
              onChange={(e) => {
                setSpeed(Number(e.target.value))
                e.target.blur()
              }}
            >
              {[0.35, 0.5, 0.75, 1].map((v) => (
                <option key={v} value={v}>
                  {Math.round(v * 100)}%
                </option>
              ))}
            </select>
            {!report && (
              <Button
                size="lg"
                variant="ghost"
                disabled={player.playing}
                onClick={() => start(lesson ? task : { ...task, level })}
              >
                <RotateCcwIcon /> Recomeçar
              </Button>
            )}
          </div>
        ) : null}
      </div>
    </div>
  )
}

function Result({
  lesson,
  course,
  samples,
  task,
  report,
  profile,
  daily,
  start,
  next,
  exit,
  demonstrate,
}: Props & { samples: Sample[]; report: Report; demonstrate: () => void }) {
  const notation = useSettings((s) => s.notation)
  const { trouble, accuracy, rhythm, errors, assisted } = report
  const sessionDone = task.phase != null && !next
  const duration = Object.values(daily.seconds ?? {}).reduce<number>((n, s) => n + (s ?? 0), 0)
  const clean = Object.values(daily.completed).filter(
    (h) => h && !h.assisted && !h.errors && !h.trouble
  ).length
  return (
    <>
      <section className="space-y-5 rounded-2xl border bg-card p-5 sm:p-7">
        <div className="grid grid-cols-3 text-center">
          {[
            [accuracy + "%", "Precisão"],
            [rhythm == null ? "—" : rhythm + "%", "Regularidade"],
            [errors, "Erros"],
          ].map(([value, label]) => (
            <div key={label} className="border-l first:border-0">
              <strong className="block text-3xl font-semibold tracking-tight tabular-nums">{value}</strong>
              <span className="text-xs text-muted-foreground sm:text-sm">{label}</span>
            </div>
          ))}
        </div>
        <div className={cn("grid gap-3", samples.length > 0 && "md:grid-cols-2")}>
          <div className="flex items-start gap-3 rounded-xl bg-muted/70 p-4">
            {trouble ? (
              <CircleHelpIcon className="mt-0.5 size-5 shrink-0 text-amber-600" />
            ) : (
              <CheckIcon className="mt-0.5 size-5 shrink-0 text-emerald-500" />
            )}
            <div aria-live="polite">
              <p className="mb-1 font-medium">
                {assisted ? "Com ajuda" : "Sem ajuda"} · {report.count}{" "}
                {report.count === 1 ? "nota" : "notas"}
              </p>
              <p className="text-sm leading-relaxed">
                {trouble
                  ? feedback(course, trouble, notation)
                  : rhythm != null && rhythm < 70
                    ? "Experimente manter o mesmo pulso do começo ao fim."
                    : lesson
                      ? assisted
                        ? "Você acertou as notas com apoio. Quando quiser, tente sem as pistas."
                        : lesson.reading
                          ? "Você leu as notas na pauta sem precisar das teclas acesas."
                          : "Você encontrou as notas sem pistas. Ótimo trabalho!"
                      : assisted
                        ? "Você chegou ao fim. Tente de novo com menos pistas."
                        : "Você acertou a sequência de memória. Volte a ela depois de outro exercício."}
              </p>
              {!lesson && (
                <p className="mt-2 text-sm text-muted-foreground">
                  {sessionDone && profile.cursor > daily.from
                    ? "Próximo trecho com apoio"
                    : "Próximo nível sugerido"}{" "}
                  · {profile.level} — {LEVELS[profile.level - 1]}
                </p>
              )}
            </div>
          </div>
          <FingerReport samples={samples} course={course} start={start} />
        </div>
        {!lesson && sessionDone && (
          <p className="text-center font-medium">
            Sessão concluída em {clock(duration)} · {clean} de 6 etapas sem ajuda e sem tropeços
          </p>
        )}
        {trouble && !lesson && (
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              variant="outline"
              onClick={() =>
                start({
                  ...reviewWindow(course, trouble),
                  level: profile.level,
                  kind: "review",
                  title: "Trecho de revisão",
                })
              }
            >
              <Repeat2Icon /> Isolar trecho
            </Button>
            <Button variant="ghost" onClick={demonstrate}>
              <EarIcon /> Rever demonstração
            </Button>
          </div>
        )}
      </section>
      {lesson ? (
        lesson.actions(report)
      ) : (
        <div className="flex flex-wrap justify-center gap-3">
          <Button
            size="lg"
            variant="outline"
            onClick={() => start({ ...task, level: task.phase === 4 ? 5 : profile.level })}
          >
            <RotateCcwIcon /> Repetir
          </Button>
          <Button size="lg" onClick={next ? () => start(next) : exit}>
            {next ? (task.phase == null ? "Ir para a sessão" : "Próxima etapa") : "Ver meu progresso"}
            <ArrowRightIcon />
          </Button>
        </div>
      )}
    </>
  )
}
