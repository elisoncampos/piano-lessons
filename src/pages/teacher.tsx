import { useAdmin } from "@/store/account"
import { hiddenMusic } from "@/content/visibility"
import {
  ArrowRightIcon,
  BrainIcon,
  CheckIcon,
  ChevronRightIcon,
  Clock3Icon,
  GraduationCapIcon,
  ListMusicIcon,
  Music2Icon,
  RefreshCwIcon,
  Repeat2Icon,
  ScanLineIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  TargetIcon,
  TimerIcon,
} from "lucide-react"
import { useEffect, useLayoutEffect, useMemo, useState } from "react"
import { GoalPicker } from "@/components/teacher/goal-picker"
import { Link, useNavigate, useLocation } from "react-router"
import { goalFromLink, studyLink } from "@/lib/teacher/navigation"
import { PianoArt } from "@/components/teacher/piano-art"
import { Studio } from "@/components/teacher/studio"
import { dueLabel, feedback, goalLabel, handLabel, windowLabel } from "@/components/teacher/labels"
import { Button } from "@/components/ui/button"
import { useLibrary } from "@/content/library"
import { songsFor } from "@/content/pieces"
import { handOptions } from "@/hooks/use-song-practice"
import { buildCourse, goalKey, phrase, skills, type Skill, type Goal } from "@/lib/teacher/course"
import {
  dailyTasks,
  emptyProfile,
  forSkill,
  LEVELS,
  nextPhase,
  phases,
  reviewWindow,
  today,
  type Task,
} from "@/lib/teacher/plan"
import { cn } from "@/lib/utils"
import { useHideDock } from "@/store/keyboard-view"
import { keyboardRange, useSettings } from "@/store/settings"
import { useVisibleSongs, useSongs } from "@/store/songs"
import { useTeacher } from "@/store/teacher"

const icons = [TimerIcon, RefreshCwIcon, SparklesIcon, ListMusicIcon, BrainIcon, Repeat2Icon]
const title = "text-xl font-semibold tracking-tight"
const muted = "text-sm text-muted-foreground"

export function TeacherPage() {
  const navigate = useNavigate()
  const admin = useAdmin()
  const SONGS = songsFor(admin)
  const library = useLibrary()
  const saved = useVisibleSongs()
  const last = useSongs((s) => s.lastSong)
  const preferred = useSongs((s) => (s.lastSong ? s.practice[s.lastSong]?.hands : undefined))
  const { goal: savedGoal, profiles, choose, newSession } = useTeacher()
  const { pathname, search, hash } = useLocation()
  const chosen = useMemo(
    () => goalFromLink(pathname, new URLSearchParams(search)) ?? (!admin && savedGoal?.kind === "song" && hiddenMusic(savedGoal.id) ? null : savedGoal),
    [pathname, search, savedGoal, admin]
  )
  const { notation, keyboardSize, chordStyle } = useSettings()
  const [picker, setPicker] = useState(false)
  const [run, setRun] = useState<{ task: Task; id: number } | null>(null)
  const [now, setNow] = useState(Date.now)
  useLayoutEffect(() => {
    document.querySelector("main")?.scrollTo({ top: 0 })
  }, [run, chosen])
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now), 60000)
    return () => window.clearInterval(timer)
  }, [])
  useHideDock(!run)
  const choices = useMemo(
    () => [
      ...saved.map(({ piece }) => ({ piece, source: "Meu MIDI" })),
      ...SONGS.map(({ piece }) => ({ piece, source: piece.credit ?? "Diatônica" })),
      ...(library ?? []).map(({ piece, collection }) => ({ piece, source: collection })),
    ],
    [saved, library, SONGS]
  )
  const id = chosen?.kind === "song" ? chosen.id : last
  const piece = choices.find((c) => c.piece.id === id)?.piece
  const goal = useMemo<Goal>(() => {
    if (chosen && (chosen.kind !== "song" || piece)) return chosen
    const initial = piece ?? SONGS[0].piece
    const options = handOptions(initial.notes)
    const hands = piece && preferred && options.includes(preferred) ? preferred : (options[0] ?? "right")
    return { kind: "song", id: initial.id, hands }
  }, [chosen, piece, preferred, SONGS])
  const course = useMemo(
    () => buildCourse(goal, piece ?? SONGS[0].piece, keyboardRange(keyboardSize), notation, chordStyle),
    [goal, piece, keyboardSize, notation, chordStyle, SONGS]
  )
  useLayoutEffect(() => {
    if (hash === "#trecho" && !run) document.getElementById("trecho")?.scrollIntoView({ block: "center" })
  }, [course, hash, run])
  if (!library && !piece && id && (!chosen || chosen.kind === "song"))
    return <p className="p-10 text-center">Carregando repertório…</p>
  if (!course || (chosen?.kind === "song" && !piece))
    return (
      <div className="p-10">
        Este objetivo está indisponível.{" "}
        <Button
          onClick={() => {
            const fallback = { kind: "song", id: "ode", hands: "right" } as const
            choose(fallback)
            navigate(studyLink(fallback), { replace: true })
          }}
        >
          Estudar Ode to Joy
        </Button>
      </div>
    )
  const key = goalKey(goal)
  const profile = profiles[key] ?? emptyProfile(goal, course.title)
  const daily = today(profile, now)
  const tasks = dailyTasks(course, profile, daily, now)
  const next = nextPhase(daily)
  const complete = next === -1
  const total = Object.keys(daily.completed).length
  const spot = profile.trouble.find((t) => t.index < course.steps.length)
  const recent = Object.values(profiles)
    .filter(
      (p) =>
        p.history.length > 0 &&
        (admin || !hiddenMusic(p.title)) &&
        goalKey(p.goal) !== key &&
        (p.goal.kind !== "song" || choices.some((c) => p.goal.kind === "song" && c.piece.id === p.goal.id))
    )
    .sort((a, b) => b.history[0].at - a.history[0].at)
  const start = (task: Task) => {
    if (!savedGoal || goalKey(savedGoal) !== key) choose(goal)
    setNow(Date.now)
    setRun((prev) => ({ task, id: (prev?.id ?? 0) + 1 }))
  }
  const mainAction = () => {
    const fresh = { ...profile, daily: undefined }
    if (complete) newSession(goal)
    start(complete ? dailyTasks(course, fresh, today(fresh, now), now)[0] : tasks[next])
  }
  if (run)
    return (
      <Studio
        key={key + "-" + keyboardSize}
        take={run.id}
        course={course}
        task={run.task}
        profile={profile}
        daily={daily}
        start={start}
        next={tasks[next]}
        exit={() => {
          setRun(null)
          setNow(Date.now)
        }}
      />
    )
  const current = phrase(course, daily.from)
  const date = new Date(now).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })
  return (
    <div className="page-enter mx-auto max-w-[1140px] space-y-6 px-4 py-6 sm:px-8 sm:py-8">
      <Link
        to={
          goal.kind === "song"
            ? "/musicas?m=" + encodeURIComponent(goal.id)
            : goal.kind === "chord"
              ? "/acordes"
              : "/escalas"
        }
        className="inline-block text-sm text-muted-foreground hover:underline"
      >
        ← Voltar para {goal.kind === "song" ? "Músicas" : goal.kind === "scale" ? "Escalas" : "Acordes"}
      </Link>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Prática guiada</h1>
          <p className="mt-1 text-sm text-muted-foreground first-letter:uppercase">{date}</p>
        </div>
        <Button size="lg" variant="outline" onClick={() => setPicker(true)}>
          <SlidersHorizontalIcon /> Trocar objetivo
        </Button>
      </header>
      {picker && <GoalPicker goal={goal} choices={choices} close={() => setPicker(false)} />}
      <section className="relative isolate overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_top_right,#344676,#191f3e_51%,#11142b)] p-6 text-white sm:p-8">
        <PianoArt
          pitches={course.steps
            .slice(current.from, current.from + 4)
            .flatMap((s) => s.notes.map((n) => n.midi))}
        />
        <div className="relative flex flex-col items-start gap-3 md:max-w-[55%]">
          <div className="flex items-center gap-2 text-sm font-medium text-amber-300">
            <TargetIcon className="size-4" /> {goalLabel[goal.kind]} · {handLabel[course.hands]}
          </div>
          <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{course.title}</h2>
          <p className="text-sm text-slate-200 sm:text-base">
            {complete
              ? "Sessão concluída. Você pode revisar ou começar outra."
              : windowLabel(course, current) +
                " · " +
                (total ? total + " de 6 etapas concluídas" : "6 etapas · cerca de 20 min")}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button
              size="xl"
              className="bg-amber-400 font-semibold text-amber-950 hover:bg-amber-300"
              onClick={mainAction}
            >
              {complete ? "Nova sessão" : total ? "Continuar sessão" : "Começar sessão"} <ArrowRightIcon />
            </Button>
            <Button
              variant="ghost"
              size="lg"
              className="hover:bg-white/10 hover:text-white"
              onClick={() => start({ ...current, level: 4, title: "Diagnóstico" })}
            >
              <ScanLineIcon /> Avaliar meu nível
            </Button>
          </div>
        </div>
      </section>
      {spot && (
        <section
          id="trecho"
          className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 px-5 py-4"
        >
          <GraduationCapIcon className="size-6 text-amber-600 dark:text-amber-400" />
          <div className="min-w-[12rem] flex-1">
            <h3 className="font-medium">Ponto de atenção</h3>
            <p className={muted}>{feedback(course, spot, notation)}</p>
          </div>
          <Button
            variant="outline"
            onClick={() =>
              start({
                ...reviewWindow(course, spot),
                kind: "review",
                title: "Trecho de revisão",
                level: profile.level,
              })
            }
          >
            Treinar trecho <ArrowRightIcon />
          </Button>
        </section>
      )}
      <div className="grid items-start gap-6 md:grid-cols-[1.2fr_1fr]">
        <section className="overflow-hidden rounded-2xl border bg-card">
          <div className="flex items-center justify-between gap-2 px-5 py-4">
            <h2 className={title}>Sessão de hoje</h2>
            <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Clock3Icon className="size-4" /> 20 min
            </span>
          </div>
          <div className="mx-5 mb-2 flex gap-1" aria-label={total + " de 6 concluídas"}>
            {tasks.map((_, i) => (
              <span
                key={i}
                className={cn(
                  "h-1 flex-1 rounded-full bg-muted",
                  daily.completed[i] && "bg-emerald-500",
                  i === next && "bg-amber-400"
                )}
              />
            ))}
          </div>
          {tasks.map((task, i) => {
            const done = daily.completed[i]
            const Icon = done ? CheckIcon : icons[i]
            return (
              <button
                key={i}
                onClick={() => start(task)}
                className="group flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-muted/60"
              >
                <span
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground",
                    done && "bg-emerald-500/10 text-emerald-600",
                    next === i && "bg-amber-400 text-amber-950"
                  )}
                >
                  <Icon className="size-5" />
                </span>
                <span className="flex-1">
                  <span className="block font-medium">
                    {task.title}
                    {task.focus && " · " + skills[task.focus]}
                  </span>
                  <span className="block text-xs text-muted-foreground sm:text-sm">
                    {done
                      ? done.accuracy + "% de precisão · " + (done.assisted ? "com ajuda" : "sem ajuda")
                      : windowLabel(course, task) +
                        " · " +
                        (i === 4 ? "Sem ajuda" : task.to - task.from + " passos")}
                  </span>
                </span>
                <span className="text-sm text-muted-foreground">{phases[i].minutes} min</span>
                <ChevronRightIcon className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </button>
            )
          })}
          <p className="px-5 pt-2 pb-5 text-xs text-muted-foreground">
            Tempos sugeridos. Repita cada trecho no seu ritmo.
          </p>
        </section>
        <div className="space-y-5">
          <section className="rounded-2xl border bg-card p-5">
            <h2 className={title}>Mapa de habilidades</h2>
            <p className="mt-1 mb-3 text-sm text-muted-foreground">
              {profile.history.length
                ? "Domínio estimado e próxima revisão"
                : "Toque um exercício para começar a avaliação."}
            </p>
            {(Object.keys(skills) as Skill[])
              .filter((k) => course.targets[k])
              .map((k) => {
                const ev = profile.skills[k]
                return (
                  <button
                    key={k}
                    className="group block w-full rounded-lg py-2.5 text-left hover:bg-muted/50"
                    onClick={() =>
                      start({
                        ...forSkill(course, k, profile),
                        title: skills[k],
                        focus: k,
                        level: k === "memory" ? 5 : profile.level,
                      })
                    }
                  >
                    <span className="mb-2 flex items-center justify-between gap-1 text-sm">
                      <span className="font-medium">{skills[k]}</span>
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        {ev ? dueLabel(ev.due, now) + " · " + ev.score + "%" : "Avaliar"}
                        <ChevronRightIcon className="size-3.5" />
                      </span>
                    </span>
                    <span className="block h-1.5 overflow-hidden rounded-full bg-muted">
                      <span
                        className={cn(
                          "block h-full rounded-full",
                          ev && ev.score >= 85 ? "bg-emerald-500" : "bg-amber-400"
                        )}
                        style={{ width: (ev?.score ?? 0) + "%" }}
                      />
                    </span>
                  </button>
                )
              })}
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              Acertos de memória pesam mais. Para conferir o dedilhado, conecte o piano MIDI e abra{" "}
              <strong>Câmera</strong> durante a aula.
            </p>
          </section>
          <div className="flex items-center gap-3 rounded-xl bg-muted/65 p-4">
            <GraduationCapIcon className="size-6 shrink-0" />
            <div>
              <p className="text-sm font-medium">
                Nível {profile.level} · {LEVELS[profile.level - 1]}
              </p>
              <p className="text-xs text-muted-foreground">A ajuda diminui conforme você avança.</p>
            </div>
          </div>
        </div>
      </div>
      {profile.history.length > 0 && (
        <section className="space-y-3">
          <h2 className={title}>Últimas tentativas</h2>
          <div className="divide-y rounded-2xl border">
            {profile.history.slice(0, 5).map((h, i) => (
              <button
                key={i}
                className="flex w-full flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3 text-left text-sm hover:bg-muted/50"
                onClick={() =>
                  start({
                    title: h.title,
                    from: h.from,
                    to: h.to,
                    focus: h.focus,
                    level: h.assisted ? profile.level : 5,
                  })
                }
              >
                <span className="min-w-40 flex-1 font-medium">
                  {h.title}
                  <span className="block text-xs text-muted-foreground">
                    {new Date(h.at).toLocaleString("pt-BR", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </span>
                <span>{h.assisted ? "Com ajuda" : "De memória"}</span>
                <span>{h.accuracy}% de precisão</span>
                <span>
                  {h.errors} {h.errors === 1 ? "erro" : "erros"}
                </span>
                <Repeat2Icon className="size-4" />
              </button>
            ))}
          </div>
        </section>
      )}
      {recent.length > 0 && (
        <section className="space-y-3 pb-6">
          <h2 className={title}>Outros objetivos</h2>
          <div className="flex flex-wrap gap-3">
            {recent.slice(0, 10).map((p) => (
              <Button
                key={goalKey(p.goal)}
                variant="outline"
                className="h-auto py-3"
                onClick={() => {
                  choose(p.goal)
                  navigate(studyLink(p.goal), { replace: true })
                }}
              >
                <Music2Icon />
                {p.title} · {handLabel[p.goal.hands]} ·{" "}
                {dueLabel(Math.min(...Object.values(p.skills).map((ev) => ev.due)), now)}
              </Button>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
