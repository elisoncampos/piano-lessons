import { hiddenMusic } from "@/content/visibility"
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronRightIcon,
  Music2Icon,
  Repeat2Icon,
  ScanLineIcon,
  SparklesIcon,
} from "lucide-react"
import { useEffect, useLayoutEffect, useState } from "react"
import { Link, useLocale, useMessages } from "@/i18n"
import { Coach } from "@/components/teacher/coaching"
import { handLabel } from "@/components/teacher/labels"
import { PianoArt } from "@/components/teacher/piano-art"
import { TeacherHeader } from "@/components/teacher/teacher-header"
import { Button } from "@/components/ui/button"
import { foundationUnit, lessonsFor, partsFor } from "@/content/catalog"
import { coursePath, nextReview, resumeStep } from "@/lib/teacher/path"
import { cn } from "@/lib/utils"
import { useAccount, useAdmin } from "@/store/account"
import { useHideDock } from "@/store/keyboard-view"
import { useProgress } from "@/store/progress"
import { useTeacher } from "@/store/teacher"

export function LearnPage() {
  const locale = useLocale()
  const m = useMessages()
  const LESSONS = lessonsFor(locale)
  const PARTS = partsFor(locale)
  const { positions, lessonsDone: done, entry } = useProgress()
  const profiles = useTeacher((s) => s.profiles)
  const name = useAccount((s) => s.user?.name.split(" ")[0])
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now), 60000)
    return () => window.clearInterval(timer)
  }, [])
  const { resume, next, start } = coursePath(done, positions, entry)
  const review = nextReview(done, profiles, now)
  const admin = useAdmin()
  const recent = Object.values(profiles)
    .filter((p) => p.history.length && (p.goal.kind !== "song" || (!p.goal.id.startsWith("aula-") && (admin || !hiddenMusic(p.goal.id, p.title)))))
    .sort((a, b) => b.history[0].at - a.history[0].at)[0]
  const [selected, select] = useState<number>()
  const current = Math.max(
    0,
    PARTS.findIndex((part) => part.id === next?.part)
  )
  const part = selected ?? current
  const chapters = PARTS.map((p) => {
    const lessons = LESSONS.filter((l) => l.part === p.id)
    return { ...p, lessons, count: lessons.filter((l) => done[l.id]).length }
  })
  const chapter = chapters[part]
  const fresh = next === LESSONS[0] && !resume && !entry && !Object.keys(done).length
  const unit = next && foundationUnit(next.id, locale)
  const step = resume && resumeStep(resume.id, positions[resume.id])
  useHideDock()
  useLayoutEffect(() => {
    document.querySelector("main")?.scrollTo(0, 0)
  }, [])
  return (
    <div className="page-enter mx-auto grid max-w-[1140px] gap-5 px-4 py-5 sm:gap-6 sm:px-8 sm:py-8">
      <TeacherHeader />
      <section className="relative isolate overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_top_right,#425889,#1b2447_51%,#11142b)] p-6 text-white sm:p-8">
        <PianoArt pitches={[60, 64, 67]} />
        <div className="relative grid justify-items-start gap-3 md:max-w-[56%]">
          <p className="flex items-center gap-2 text-sm font-medium text-amber-300">
            <SparklesIcon className="size-4" />
            {fresh
              ? m.learn.firstSteps
              : resume
                ? m.learn.resumeStep
                    .replace("{step}", String(step! + 1))
                    .replace("{total}", String(resume.steps.length))
                : next
                  ? m.learn.suggestion.replace(
                      "{part}",
                      PARTS.find((p) => p.id === next.part)?.title ?? next.part
                    )
                  : m.learn.planDone}
          </p>
          <h2 className="max-w-[22ch] text-3xl leading-[1.09] font-semibold tracking-tight text-balance sm:text-4xl lg:text-[2.6rem]">
            {fresh ? m.learn.firstSong : (next?.title ?? m.learn.pickNext)}
          </h2>
          <p className="max-w-[46ch] text-base leading-relaxed text-slate-200">
            {fresh
              ? name
                ? m.learn.guideIntroNamed.replace("{name}", name)
                : m.learn.guideIntro.replace("{name}", "")
              : resume
                ? resume.steps[step!].title
                : unit
                  ? unit.aim
                  : next
                    ? next.steps[0].title
                    : m.learn.afterBasics}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button
              size="xl"
              nativeButton={false}
              className="bg-amber-400 font-semibold text-amber-950 hover:bg-amber-300"
              render={<Link to={next ? "/licao/" + next.id : "/musicas"} />}
            >
              {fresh
                ? m.learn.startFromScratch
                : resume
                  ? m.learn.continueLesson
                  : next
                    ? m.learn.openSuggestion
                    : m.learn.chooseSong}{" "}
              <ArrowRightIcon />
            </Button>
            {unit && (
              <Button
                size="lg"
                variant="ghost"
                nativeButton={false}
                className="hover:bg-white/10 hover:text-white"
                render={<Link to="/nivel" />}
              >
                <ScanLineIcon />
                {fresh ? m.learn.placement : m.learn.testLevel}
              </Button>
            )}
          </div>
        </div>
      </section>
      {review && (
        <section className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 px-5 py-4">
          <Repeat2Icon className="size-5 text-amber-600 dark:text-amber-400" />
          <div className="min-w-44 flex-1">
            <h2 className="font-medium">Revisão · {review.unit.title}</h2>
            <p className="text-sm text-muted-foreground">{review.reason}</p>
          </div>
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link to={"/licao/" + review.unit.id + "?revisao"} />}
          >
            Revisar agora <ArrowRightIcon />
          </Button>
        </section>
      )}
      {recent && (
        <section className="space-y-2">
          <h2 className="font-medium">
            Última prática · {recent.title} · {handLabel[recent.goal.hands]}
          </h2>
          <Coach goal={recent.goal} tip="Vamos retomar de onde você parou?" />
        </section>
      )}
      <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:gap-6">
        <section className="rounded-2xl border bg-card p-4 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-semibold tracking-tight">{chapter.title}</h2>
            <span className="text-sm whitespace-nowrap text-muted-foreground">
              {chapter.count} de {chapter.lessons.length}
            </span>
          </div>
          {chapter.goal && (
            <p className="mt-1 flex items-start gap-1.5 text-sm text-muted-foreground">
              <Music2Icon className="mt-0.5 size-4 shrink-0" />
              Você vai tocar {chapter.goal}.
            </p>
          )}
          <ol className="mt-4">
            {chapter.lessons.map((lesson, i) => {
              const complete = !!done[lesson.id]
              const active = next?.id === lesson.id
              const skipped = LESSONS.indexOf(lesson) < start
              return (
                <li className="relative" key={lesson.id}>
                  {i !== chapter.lessons.length - 1 && (
                    <span aria-hidden className="absolute top-1/2 left-[30px] h-full w-0.5 bg-border" />
                  )}
                  <Link
                    className={cn(
                      "group relative flex items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-muted",
                      active && "bg-amber-500/10 hover:bg-amber-500/15"
                    )}
                    to={"/licao/" + lesson.id}
                    aria-current={active ? "step" : undefined}
                  >
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-full border bg-card text-sm font-semibold text-muted-foreground",
                        complete && "border-emerald-600 bg-emerald-600 text-white",
                        active && "border-amber-400 bg-amber-400 text-amber-950"
                      )}
                    >
                      {complete ? <CheckIcon className="size-5" aria-label="Concluída" /> : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{lesson.title}</span>
                      <span className="block text-xs text-muted-foreground">
                        {positions[lesson.id]
                          ? "Em andamento · Etapa " + (resumeStep(lesson.id, positions[lesson.id]) + 1)
                          : complete
                            ? "Concluída"
                            : skipped
                              ? "Opcional após o teste"
                              : lesson.steps.length + (part === 0 || part === 7 ? " práticas" : " passos")}
                      </span>
                    </span>
                    {active ? (
                      <ArrowRightIcon className="size-5 text-amber-600 dark:text-amber-400" />
                    ) : (
                      <ChevronRightIcon className="size-4 text-muted-foreground group-hover:text-foreground" />
                    )}
                  </Link>
                </li>
              )
            })}
          </ol>
        </section>
        <section className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold tracking-tight">Mapa do curso</h2>
            <span className="text-sm text-muted-foreground">
              {m.learn.lessonsCount
                .replace("{done}", String(LESSONS.filter((l) => done[l.id]).length))
                .replace("{total}", String(LESSONS.length))}
            </span>
          </div>
          <div className="grid gap-1" aria-label="Partes do curso">
            {chapters.map(({ title, lessons, count }, i) => (
              <button
                key={title}
                type="button"
                aria-pressed={part === i}
                className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-muted aria-pressed:bg-muted aria-pressed:font-semibold"
                onClick={(e) => {
                  select(i)
                  if (window.matchMedia("(max-width:767px)").matches)
                    e.currentTarget
                      .closest("section")
                      ?.previousElementSibling?.scrollIntoView({ block: "start" })
                }}
              >
                <span className="text-xs text-muted-foreground tabular-nums">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="flex-1">{title}</span>
                {count === lessons.length ? (
                  <CheckIcon className="size-4 text-emerald-500" />
                ) : (
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {count}/{lessons.length}
                  </span>
                )}
              </button>
            ))}
          </div>
          <Link
            to="/nivel"
            className="flex items-center gap-2 border-t pt-4 text-sm font-medium hover:underline"
          >
            <ScanLineIcon className="size-4" />
            Teste de nível · 3 desafios <ChevronRightIcon className="ml-auto size-4" />
          </Link>
        </section>
      </div>
    </div>
  )
}
