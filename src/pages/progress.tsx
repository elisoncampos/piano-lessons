import { hiddenMusic } from "@/content/visibility"
import { useEffect, useLayoutEffect, useState } from "react"
import { Link } from "react-router"
import {
  ArrowRightIcon,
  BookOpenIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleCheckIcon,
  FlameIcon,
  GraduationCapIcon,
  LayersIcon,
  ListMusicIcon,
  Music2Icon,
  PianoIcon,
  SparklesIcon,
  StarIcon,
  TargetIcon,
  TrophyIcon,
  ZapIcon,
} from "lucide-react"
import { coursePath, resumeStep } from "@/lib/teacher/path"
import { LESSONS } from "@/content/lessons"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { exportData, staticSite, useAccount, useAdmin } from "@/store/account"
import { useJournal } from "@/store/journal"
import { useProgress } from "@/store/progress"
import {
  categories,
  dailyGoals,
  emptyDay,
  kinds,
  levelSize,
  localDate,
  points,
  shiftDay,
  summarize,
  type Journal,
} from "../../shared/journey"

const box = "min-w-0 rounded-2xl border bg-card p-5 sm:p-6"
const heading = "text-lg font-semibold tracking-tight"
const muted = "text-sm text-muted-foreground"
const icons = {
  lesson: BookOpenIcon,
  song: Music2Icon,
  scale: ListMusicIcon,
  chord: PianoIcon,
  quiz: TargetIcon,
}
const medals = [
  Music2Icon,
  BookOpenIcon,
  FlameIcon,
  StarIcon,
  ListMusicIcon,
  LayersIcon,
  GraduationCapIcon,
  TrophyIcon,
]
const links = { lesson: "/aprender", song: "/musicas", scale: "/escalas", chord: "/acordes", quiz: "/treino" }
const fmt = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Date(day + "T12:00:00").toLocaleDateString("pt-BR", options).replace(".", "")
const short = (day: string) => fmt(day, { day: "numeric", month: "short" })
const percent = (n: number, d: number) => (d ? Math.round(n / d) + "%" : "—")

function Week({ journal, today, target }: { journal: Journal; today: string; target: number }) {
  const [offset, move] = useState(0)
  const [selection, select] = useState<string>()
  const end = shiftDay(today, offset * 7)
  const week = Array.from({ length: 7 }, (_, i) => {
    const key = shiftDay(end, i - 6)
    const stats = journal.days[key] ?? emptyDay()
    return { key, stats, xp: points(stats) }
  })
  const chosen = week.find((d) => d.key === selection)
  const max = Math.max(target, ...week.map((d) => d.xp))
  const totals = week.reduce(
    (t, { stats, xp }) => ({
      xp: t.xp + xp,
      accuracy: t.accuracy + stats.accuracy,
      assessed: t.assessed + stats.assessed,
    }),
    { xp: 0, accuracy: 0, assessed: 0 }
  )
  const result = chosen ? { ...chosen.stats, xp: chosen.xp } : totals
  return (
    <section className={box}>
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h2 className={heading}>Atividade</h2>
        <div className="flex items-center gap-1 text-xs">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Semana anterior"
            onClick={() => move(offset - 1)}
          >
            <ChevronLeftIcon />
          </Button>
          {short(week[0].key)} – {short(end)}
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Próxima semana"
            disabled={!offset}
            onClick={() => move(offset + 1)}
          >
            <ChevronRightIcon />
          </Button>
        </div>
      </div>
      <p aria-live="polite" className={muted + " mt-2"}>
        <strong className="text-foreground">{result.xp} XP </strong>
        {chosen ? "em " + short(chosen.key) : offset ? "nesses 7 dias" : "nos últimos 7 dias"}
        {result.assessed > 0 && " · " + percent(result.accuracy, result.assessed) + " de precisão"}
      </p>
      <div className="relative mt-5 grid grid-cols-7 gap-1">
        <div className="pointer-events-none absolute inset-x-0 top-5 h-24">
          <div
            className="absolute w-full border-t border-dashed border-amber-500/45"
            style={{ bottom: (100 * target) / max + "%" }}
          />
        </div>
        {week.map(({ key, xp }) => (
          <button
            key={key}
            type="button"
            aria-label={short(key) + ", " + xp + " XP"}
            aria-pressed={chosen?.key === key}
            onClick={() => select(chosen?.key === key ? undefined : key)}
            className={cn(
              "relative grid justify-items-center rounded-lg pb-1 text-xs hover:bg-muted",
              chosen?.key === key && "bg-muted"
            )}
          >
            <span className="h-5 tabular-nums">{xp || ""}</span>
            <span className="flex h-24 w-1/2 max-w-9 items-end rounded-md bg-muted/60">
              <span
                className={cn(
                  "block min-h-1 w-full rounded-md",
                  xp >= target ? "bg-emerald-500" : xp ? "bg-amber-400" : "bg-muted-foreground/30"
                )}
                style={{ height: (100 * xp) / max + "%" }}
              />
            </span>
            <span
              className={cn(
                "mt-2 text-muted-foreground capitalize",
                key === today && "font-bold text-foreground"
              )}
            >
              {key === today ? "Hoje" : fmt(key, { weekday: "short" })}
            </span>
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <i className="size-2 rounded-full bg-amber-400" />
          Em prática
        </span>
        <span className="flex items-center gap-1.5">
          <i className="size-2 rounded-full bg-emerald-500" />
          Meta atingida
        </span>
        <span className="ml-auto">Meta atual · {target} XP</span>
      </div>
    </section>
  )
}

function Daily({ stats, target }: { stats: ReturnType<typeof summarize>; target: number }) {
  const day = stats.today
  const xp = points(day)
  const missions = [
    { label: "Pratique uma música", done: day.song > 0, to: "/musicas" },
    { label: "Toque uma escala ou acorde", done: day.scale + day.chord > 0, to: "/escalas" },
    { label: "Complete uma aula ou acerte um quiz", done: day.lesson + day.quiz > 0, to: "/treino" },
  ]
  const user = useAccount((s) => s.user)
  return (
    <section className={box}>
      <div className="flex items-center gap-4">
        <div className="relative grid size-20 shrink-0 place-items-center">
          <svg viewBox="0 0 80 80" className="absolute inset-0 -rotate-90" aria-hidden="true">
            <circle cx="40" cy="40" r="35" strokeWidth="7" className="fill-none stroke-muted" />
            <circle
              cx="40"
              cy="40"
              r="35"
              strokeWidth="7"
              className={cn("fill-none", xp >= target ? "stroke-emerald-500" : "stroke-amber-400")}
              pathLength="100"
              strokeDasharray={Math.min(100, (100 * xp) / target) + " 100"}
              strokeLinecap={xp ? "round" : "butt"}
            />
          </svg>
          {xp >= target ? (
            <CheckIcon className="size-7 text-emerald-500" />
          ) : (
            <span className="font-bold">{percent(100 * xp, target)}</span>
          )}
        </div>
        <div>
          <h2 className={heading}>{xp >= target ? "Meta atingida!" : "Meta de hoje"}</h2>
          <p className={muted}>
            {xp} de {target} XP
          </p>
          {user ? (
            <Link className="text-xs font-medium underline underline-offset-2" to="/conta">
              Ajustar meta
            </Link>
          ) : (
            <select
              aria-label="Meta diária"
              className="mt-1 text-xs"
              value={target}
              onChange={(e) => useJournal.setState({ target: Number(e.target.value) })}
            >
              {dailyGoals.map((n) => (
                <option key={n} value={n}>
                  {n} XP por dia
                </option>
              ))}
            </select>
          )}
        </div>
      </div>
      <div className="mt-5 grid gap-2.5 border-t pt-4">
        <h3 className="flex justify-between text-sm font-semibold">
          Missões diárias{" "}
          <span className="text-muted-foreground">{missions.filter((m) => m.done).length} / 3</span>
        </h3>
        {missions.map((m) => (
          <Link key={m.label} to={m.to} className="flex items-center gap-2 text-sm hover:underline">
            <CircleCheckIcon
              className={cn("size-4 shrink-0", m.done ? "text-emerald-500" : "text-muted-foreground/60")}
            />
            <span className={m.done ? "text-muted-foreground line-through" : ""}>{m.label}</span>
            {!m.done && <ChevronRightIcon className="ml-auto size-4 shrink-0 text-muted-foreground" />}
          </Link>
        ))}
      </div>
    </section>
  )
}

export function ProgressPage() {
  const { user, status } = useAccount()
  const { journal, target } = useJournal()
  const admin = useAdmin()
  const recent = journal.recent.filter(({kind, title, lesson}) =>
    (kind !== "lesson" && kind !== "song") || admin || !hiddenMusic(title, lesson))
  const lessons = useProgress((s) => s.lessonsDone)
  const [today, setToday] = useState(() => localDate(Date.now()))
  const [more, showMore] = useState(false)
  useLayoutEffect(() => {
    document.querySelector("main")?.scrollTo(0, 0)
  }, [])
  useEffect(() => {
    const timer = window.setInterval(() => setToday(localDate(Date.now())), 30000)
    return () => window.clearInterval(timer)
  }, [])
  const stats = summarize(journal, today)
  const { total, badges, level, xp } = stats
  const positions = useProgress((s) => s.positions)
  const entry = useProgress((s) => s.entry)
  const { resume, next } = coursePath(lessons, positions, entry)
  const done = LESSONS.filter((l) => lessons[l.id]).length
  const levelXp = xp % levelSize
  const active = points(stats.today) > 0
  return (
    <div className="mx-auto grid w-full max-w-[1140px] gap-5 px-4 py-6 sm:px-7 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Meu progresso</h1>
        {user ? (
          <Link to="/conta" className={muted + " max-w-full truncate hover:underline"}>
            {user.name} ·{" "}
            {status === "synced" ? "Sincronizado" : status === "saving" ? "Salvando…" : "Ver conta"}
          </Link>
        ) : staticSite ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className={muted}>Progresso salvo neste navegador</span>
            <Button variant="outline" size="sm" onClick={exportData}>
              Exportar progresso
            </Button>
          </div>
        ) : (
          <Link className="text-sm hover:underline" to="/conta?cadastro">
            Visitante ·{" "}
            <strong className="font-medium text-amber-700 dark:text-amber-400">Criar conta e salvar →</strong>
          </Link>
        )}
      </div>
      <section className="relative isolate overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_top_left,#364575,#1a2040_57%,#11142b)] p-5 text-white sm:p-7">
        <div className="grid items-center gap-6 md:grid-cols-[1fr_1.05fr] md:gap-12">
          <div>
            <div className="flex items-center gap-2 text-sm font-medium text-amber-300">
              <SparklesIcon className="size-4" /> Nível {level}
            </div>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">{xp.toLocaleString("pt-BR")} XP</h2>
            <div className="my-3 h-2 overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-amber-400 transition-all"
                style={{ width: (100 * levelXp) / levelSize + "%" }}
              />
            </div>
            <p className="text-sm text-slate-200">
              Faltam {levelSize - levelXp} XP para o nível {level + 1}
            </p>
          </div>
          <div className="grid grid-cols-3 divide-x divide-white/15 text-center">
            {[
              {
                Icon: FlameIcon,
                value: stats.streak,
                label: stats.streak === 1 ? "Dia seguido" : "Dias seguidos",
                color: "text-orange-400",
              },
              {
                Icon: TargetIcon,
                value: percent(total.accuracy, total.assessed),
                label: "Precisão",
                color: "text-sky-300",
              },
              {
                Icon: BookOpenIcon,
                value: done + " / " + LESSONS.length,
                label: "Aulas",
                color: "text-violet-300",
              },
            ].map(({ Icon, value, label, color }) => (
              <div key={label} className="grid justify-items-center gap-1.5">
                <Icon className={cn("size-6", color)} />
                <strong className="text-xl font-semibold sm:text-2xl">{value}</strong>
                <span className="text-xs text-slate-200 sm:text-sm">{label}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-white/15 pt-5">
          <div className="min-w-[12rem] flex-1">
            <p className="text-sm text-indigo-200">
              {resume
                ? "Retomar · Passo " +
                  (resumeStep(resume.id, positions[resume.id]) + 1) +
                  " de " +
                  resume.steps.length
                : next
                  ? "Próxima aula"
                  : "Plano concluído"}
            </p>
            <p className="font-semibold">{next?.title ?? "Hora de explorar novas músicas"}</p>
          </div>
          <Link to="/aprender" className="mr-2 flex items-center gap-2 text-sm font-medium hover:underline">
            <GraduationCapIcon className="size-5" />
            Meu plano
          </Link>
          <Link
            to={next ? "/licao/" + next.id : "/musicas"}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-amber-400 px-4 text-sm font-semibold text-slate-950 hover:bg-amber-300"
          >
            {next ? (resume || done ? "Continuar aulas" : "Começar aula") : "Explorar músicas"}
            <ArrowRightIcon className="size-4" />
          </Link>
        </div>
      </section>
      <div className="grid min-w-0 gap-5 md:grid-cols-[1.35fr_1fr]">
        <Week journal={journal} today={today} target={target} />
        <Daily stats={stats} target={target} />
      </div>
      <section className={box}>
        <div className="flex items-center justify-between">
          <h2 className={heading}>Conquistas</h2>
          <span className={muted}>
            {badges.filter((b) => b.earned).length} de {badges.length}
          </span>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4 lg:grid-cols-8">
          {badges.map(({ title, hint, target, value, earned }, i) => {
            const Medal = medals[i]
            return (
              <div key={title} className="grid content-start justify-items-center gap-1 text-center">
                <div
                  className={cn(
                    "relative mb-2 grid size-14 place-items-center rounded-full border-4 ring-1",
                    earned
                      ? "border-amber-200 bg-gradient-to-br from-yellow-200 to-amber-500 text-amber-950 ring-amber-500"
                      : "border-muted bg-muted/60 text-muted-foreground ring-border"
                  )}
                >
                  <Medal className="size-6" />
                  {earned && (
                    <CheckIcon
                      aria-label="Conquistada"
                      className="absolute -right-1 -bottom-1 size-5 rounded-full bg-emerald-600 p-0.5 text-white"
                    />
                  )}
                </div>
                <strong className="text-sm font-semibold">{title}</strong>
                <span className="text-xs text-muted-foreground">{hint}</span>
                {!earned && (
                  <small className="text-xs text-muted-foreground">
                    {value}/{target}
                  </small>
                )}
              </div>
            )
          })}
        </div>
      </section>
      <div className="grid min-w-0 items-start gap-5 md:grid-cols-[1.35fr_1fr]">
        <section className={box}>
          <h2 className={heading}>Histórico recente</h2>
          {!recent.length && (
            <p className={muted + " mt-4"}>
              Conclua uma aula ou toque com o professor para registrar sua primeira atividade.
            </p>
          )}
          <ul className="mt-3 divide-y">
            {recent.slice(0, more ? 40 : 5).map(({ kind, title, at, accuracy, assisted }, i) => {
              const Icon = icons[kind]
              return (
                <li className="flex items-center gap-3 py-3" key={at + "-" + i}>
                  <Icon className="size-5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{title}</p>
                    <p className="text-xs text-muted-foreground">
                      {short(localDate(at))} ·{" "}
                      {new Date(at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} ·{" "}
                      {categories[kind]}
                      {assisted ? " · Com ajuda" : ""}
                    </p>
                  </div>
                  {accuracy != null ? (
                    <span className="text-sm font-medium">{accuracy}%</span>
                  ) : (
                    <CheckIcon className="size-4 text-emerald-500" />
                  )}
                </li>
              )
            })}
          </ul>
          {recent.length > 5 && (
            <Button variant="ghost" onClick={() => showMore(!more)}>
              {more ? "Mostrar menos" : "Ver mais"}
            </Button>
          )}
        </section>
        <section className={box}>
          <h2 className={heading}>Sua prática</h2>
          <p className={muted + " mt-1"}>
            {stats.days} {stats.days === 1 ? "dia ativo" : "dias ativos"} · Recorde de {stats.best}{" "}
            {stats.best === 1 ? "dia" : "dias"}
          </p>
          <div className="my-5 grid gap-3">
            {kinds.map((k) => (
              <Link
                key={k}
                to={links[k]}
                className="flex items-center justify-between text-sm hover:underline"
              >
                {categories[k]} <b>{total[k]}</b>
              </Link>
            ))}
          </div>
          {stats.streak > 0 && !active && (
            <p className={muted + " mb-3"}>Pratique hoje para manter a sequência.</p>
          )}
          {total.seconds > 0 && (
            <p className={muted + " mb-3"}>
              Tempo com o professor · {Math.floor(total.seconds / 60)} min {total.seconds % 60} s
            </p>
          )}
          <details className="border-t pt-4 text-sm">
            <summary className="cursor-pointer font-medium">
              <ZapIcon className="mr-1 inline size-4 text-amber-500" />
              Como ganhar XP
            </summary>
            <p className={muted + " mt-3 leading-relaxed"}>
              Aulas valem 20 XP na primeira conclusão. Cada prática de música vale 10, cada escala vale 6 e
              acordes e acertos de quiz sem dica valem 3. Faça 100% sem ajuda em uma execução avaliada para
              ganhar mais 5 XP. A precisão é a média das execuções avaliadas.
            </p>
          </details>
        </section>
      </div>
    </div>
  )
}
