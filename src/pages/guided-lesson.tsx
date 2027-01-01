import { useLayoutEffect, useMemo, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router"
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, GraduationCapIcon, RotateCcwIcon } from "lucide-react"
import { Studio } from "@/components/teacher/studio"
import { Button } from "@/components/ui/button"
import { LESSONS } from "@/content/lessons"
import { checkpoint, placement, readings, type Foundation } from "@/content/foundations"
import { buildCourse, goalKey } from "@/lib/teacher/course"
import { emptyProfile, reviewWindow, today, type Task } from "@/lib/teacher/plan"
import { foundationGoal, lessonTask, placementResult, resumeStep } from "@/lib/teacher/path"
import { keyboardRange, useSettings } from "@/store/settings"
import { useProgress } from "@/store/progress"
import { useTeacher } from "@/store/teacher"
import { useFocusKeyboard, useKeyboardDisplay } from "@/store/keyboard-view"
import { position } from "@/lib/music/tutor"
import { cn } from "@/lib/utils"
import { ScoreRoll } from "@/components/music/score-roll"

const gold = "bg-amber-400 font-semibold text-amber-950 hover:bg-amber-300"

function Predict({ unit, begin }: { unit: Foundation; begin: () => void }) {
  const [picked, answer] = useState<number>()
  const reading = readings.includes(unit)
  const keyboard = useMemo(
    () =>
      unit.id === "postura"
        ? { tutor: position("right", [60, 62, 64, 65, 67], [1, 2, 3, 4, 5]) }
        : { hideLabels: true },
    [unit.id]
  )
  useKeyboardDisplay(keyboard)
  useFocusKeyboard(48, 76)
  return (
    <div className="page-enter mx-auto flex min-h-full max-w-3xl flex-col gap-5 px-4 py-4 sm:py-6">
      <Link
        to={reading ? "/partitura" : "/aprender"}
        className="flex items-center gap-2 self-start text-sm text-muted-foreground"
      >
        <ArrowLeftIcon className="size-4" /> {reading ? "Leitura de partitura" : "Aulas guiadas"}
      </Link>
      <section className="my-auto grid gap-5 rounded-2xl border bg-card p-5 sm:p-8">
        <p className="flex items-center gap-2 text-sm font-medium text-amber-700 dark:text-amber-300">
          <GraduationCapIcon className="size-5" />
          Meu Professor · {unit.title}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{unit.question}</h1>
        {reading && (
          <ScoreRoll
            notes={unit.music.notes}
            meter={unit.music.meter}
            beat={0}
            roll={false}
            className="h-36"
          />
        )}
        <div className="flex flex-wrap gap-2">
          {unit.answers.map((label, i) => (
            <Button
              key={i}
              size="lg"
              variant="outline"
              disabled={picked != null}
              className={cn(
                "h-auto min-h-11 flex-auto whitespace-normal disabled:opacity-80",
                picked != null && i === unit.correct && "border-emerald-500 bg-emerald-500/15",
                picked === i && picked !== unit.correct && "border-orange-400"
              )}
              onClick={() => answer(i)}
            >
              {picked != null && i === unit.correct && <CheckIcon />}
              {label}
            </Button>
          ))}
        </div>
        {picked == null ? (
          <Button
            variant="link"
            className="justify-self-start px-0 text-sm text-muted-foreground"
            onClick={() => answer(-1)}
          >
            Ainda não sei, me ensine
          </Button>
        ) : (
          <div className="grid gap-4" role="status">
            <p className="rounded-xl bg-muted px-4 py-3 leading-relaxed">
              <strong>
                {picked === unit.correct ? "Isso! " : picked < 0 ? "Vamos descobrir. " : "Quase! "}
              </strong>
              {unit.explanation}
            </p>
            <Button size="xl" className={gold + " justify-self-start"} onClick={begin}>
              Praticar no piano <ArrowRightIcon />
            </Button>
          </div>
        )}
      </section>
    </div>
  )
}

export function PlacementPage() {
  const [probe, setProbe] = useState(0)
  return (
    <GuidedLesson key={probe} unit={placement[probe]} test={probe} nextTest={() => setProbe(probe + 1)} />
  )
}

export default function GuidedLesson({
  unit,
  test,
  nextTest,
}: {
  unit: Foundation
  test?: number
  nextTest?: () => void
}) {
  const navigate = useNavigate()
  const [query] = useSearchParams()
  const review = query.has("revisao")
  const reading = readings.includes(unit)
  const probe = test != null
  const { positions, markLesson, savePosition, place } = useProgress()
  const [round, setRound] = useState(() => {
    if (probe || review) return checkpoint(unit)
    const pos = positions[unit.id]
    return pos ? resumeStep(unit.id, pos) : -1
  })
  const [run, setRun] = useState<{ take: number; task?: Task }>({ take: 0 })
  const [now] = useState(Date.now)
  const { keyboardSize, notation, chordStyle } = useSettings()
  const course = useMemo(
    () => buildCourse(foundationGoal(unit), unit.music, keyboardRange(keyboardSize), notation, chordStyle)!,
    [unit, notation, keyboardSize, chordStyle]
  )
  const profile =
    useTeacher((s) => s.profiles[goalKey(course.goal)]) ?? emptyProfile(course.goal, course.title)
  const step = unit.steps[round]
  const home = reading ? "/partitura" : "/aprender"
  useLayoutEffect(() => {
    document.querySelector("main")?.scrollTo(0, 0)
  }, [round, run.take])
  function advance(n: number) {
    setRound(n)
    setRun((r) => ({ take: r.take + 1 }))
    savePosition(unit.id, n, true)
  }
  if (!step) return <Predict unit={unit} begin={() => advance(0)} />
  const original = lessonTask(step, probe)
  const task = run.task ?? original
  const repair = task.title !== original.title
  const final = round === unit.steps.length - 1
  const next = LESSONS[LESSONS.findIndex((l) => l.id === unit.id) + 1]
  const caption = probe
    ? "Teste de nível · " + (test + 1) + " de " + placement.length
    : review
      ? "Revisão · " + unit.title
      : unit.title + " · Etapa " + (round + 1) + " de " + unit.steps.length
  function start(t: Task) {
    setRun((r) => ({
      take: r.take + 1,
      task: { ...t, from: Math.max(t.from, original.from), to: Math.min(t.to, original.to), lesson: true },
    }))
  }
  function teach() {
    place(unit.id)
    navigate("/licao/" + unit.id)
  }
  return (
    <Studio
      take={run.take}
      course={course}
      profile={profile}
      task={task}
      daily={today(profile, now)}
      exit={() => navigate(home)}
      start={start}
      lesson={{
        caption,
        reading,
        prompt: repair ? "Toque só este trecho. Depois voltamos ao exercício inteiro." : step.text,
        hint: step.hint,
        teach: probe ? teach : undefined,
        onComplete(report) {
          if (repair || review) return
          if (probe) {
            const result = placementResult(test, report)
            if (result.finished) place(result.recommended.id)
            return
          }
          if (step.check && report.errors) return
          if (final) markLesson(unit.id, unit.title)
          else savePosition(unit.id, round + 1, true)
        },
        actions(report) {
          if (probe && !repair) {
            const result = placementResult(test, report)
            return (
              <div className="grid justify-items-center gap-3 text-center">
                <p>
                  {result.finished
                    ? "Sugiro começar por “" + result.recommended.title + "”. " + result.recommended.aim
                    : "Você conseguiu sem ajuda. Vamos ao próximo desafio."}
                </p>
                <Button
                  className={gold}
                  size="lg"
                  onClick={result.finished ? () => navigate("/licao/" + result.recommended.id) : nextTest}
                >
                  {result.finished ? "Começar aula" : "Próximo desafio"}
                  <ArrowRightIcon />
                </Button>
                <Button variant="ghost" onClick={() => start(original)}>
                  Tentar de novo
                </Button>
              </div>
            )
          }
          const retry = !!(step.check && report.errors)
          const spot = report.trouble
          const section = spot ? reviewWindow(course, spot) : null
          return (
            <div className="grid justify-items-center gap-3 text-center">
              <p className="font-medium">
                {repair
                  ? "Vamos retomar a sequência."
                  : retry
                    ? "Repita sem trocar nenhuma nota. Se precisar, peça uma dica."
                    : review
                      ? "Revisão concluída."
                      : final
                        ? "Aula concluída! " + (next ? "A seguir, " + next.title + "." : "")
                        : "Agora vamos praticar “" + unit.steps[round + 1].title + "”."}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {section && !repair && original.to - original.from > 3 && (
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => start({ ...section, level: 1, kind: "review", title: "Trecho de revisão" })}
                  >
                    Isolar trecho
                  </Button>
                )}
                <Button
                  size="lg"
                  variant={retry || repair ? "default" : "outline"}
                  onClick={() => start(original)}
                >
                  <RotateCcwIcon />
                  {repair ? "Retomar exercício" : "Repetir"}
                </Button>
                {!retry && !repair && (
                  <Button
                    size="lg"
                    className={gold}
                    onClick={() => {
                      if (review) return navigate(home)
                      if (!final) return advance(round + 1)
                      if (reading && !next) {
                        navigate("/musicas")
                        return
                      }
                      navigate(next ? "/licao/" + next.id : home)
                    }}
                  >
                    {review
                      ? "Ver meu plano"
                      : !final
                        ? "Próxima etapa"
                        : next
                          ? "Próxima aula"
                          : "Escolher música"}
                    <ArrowRightIcon />
                  </Button>
                )}
                {final && !review && !repair && !retry && (
                  <Button size="lg" variant="ghost" onClick={() => navigate(home)}>
                    Ver meu plano
                  </Button>
                )}
              </div>
            </div>
          )
        },
      }}
    />
  )
}
