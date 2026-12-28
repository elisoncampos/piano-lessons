import { ArrowRightIcon, CheckIcon, GraduationCapIcon, PlayIcon, SquareIcon } from "lucide-react"
import { useLayoutEffect, useState } from "react"
import { Link } from "react-router"
import { ScoreRoll } from "@/components/music/score-roll"
import { Button } from "@/components/ui/button"
import { readings } from "@/content/foundations"
import { usePiecePlayer } from "@/hooks/use-piece-player"
import { cn } from "@/lib/utils"
import { useHideDock } from "@/store/keyboard-view"
import { useProgress } from "@/store/progress"

export function ReadingPage() {
  useHideDock()
  const { lessonsDone, positions } = useProgress()
  const [unit, setUnit] = useState(
    () => readings.find((u) => positions[u.id]) ?? readings.find((u) => !lessonsDone[u.id]) ?? readings[0]
  )
  const player = usePiecePlayer()
  const { music } = unit
  useLayoutEffect(() => {
    document.querySelector("main")?.scrollTo(0, 0)
  }, [])
  return (
    <div className="page-enter mx-auto grid max-w-[1140px] gap-6 px-4 py-6 sm:px-8 sm:py-8">
      <header>
        <p className="mb-2 flex items-center gap-2 text-sm font-medium text-amber-700 dark:text-amber-300">
          <GraduationCapIcon className="size-5" /> Meu Professor · Leitura
        </p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Aprenda a ler partitura</h1>
        <p className="mt-2 text-muted-foreground">
          Siga a nota até a linha dourada. A altura indica a tecla e o comprimento da barra mostra a duração.
        </p>
      </header>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <section className="min-w-0 overflow-hidden rounded-2xl bg-[#111728] text-white">
          <div className="flex items-center justify-between gap-2 p-5">
            <h2 className="text-xl font-semibold">{unit.title}</h2>
            <Button
              variant="ghost"
              className="shrink-0 bg-white/10 hover:bg-white/20 hover:text-white"
              onClick={() => (player.playing ? player.stop() : player.play(music.notes, { bpm: music.bpm }))}
            >
              {player.playing ? (
                <>
                  <SquareIcon /> Parar
                </>
              ) : (
                <>
                  <PlayIcon /> Ver e ouvir
                </>
              )}
            </Button>
          </div>
          <ScoreRoll
            notes={music.notes}
            meter={music.meter}
            beat={player.beat ?? 0}
            roll
            className="h-72 rounded-none sm:h-[330px]"
          />
          <div className="flex flex-wrap items-center justify-between gap-3 p-5">
            <span className="flex gap-3 text-xs">
              <span className="text-sky-300">● Mão direita</span>
              <span className="text-orange-300">● Mão esquerda</span>
            </span>
            <Button
              size="lg"
              nativeButton={false}
              className="bg-amber-400 text-amber-950 hover:bg-amber-300"
              render={<Link to={"/licao/" + unit.id} />}
            >
              {positions[unit.id] ? "Continuar aula" : lessonsDone[unit.id] ? "Refazer aula" : "Começar aula"}{" "}
              <ArrowRightIcon />
            </Button>
          </div>
        </section>
        <section className="rounded-2xl border bg-card p-4 sm:p-5">
          <h2 className="mb-3 px-2 text-lg font-semibold">Do primeiro Dó às duas mãos</h2>
          {readings.map((u, i) => (
            <button
              key={u.id}
              aria-pressed={unit === u}
              onClick={() => {
                player.stop()
                setUnit(u)
              }}
              className="flex w-full items-start gap-3 rounded-xl px-3 py-3.5 text-left hover:bg-muted aria-pressed:bg-amber-500/10"
            >
              <span
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold",
                  u === unit && "bg-amber-400 text-amber-950"
                )}
              >
                {lessonsDone[u.id] ? <CheckIcon className="size-4" /> : i + 1}
              </span>
              <span>
                <strong className="font-medium">{u.title}</strong>
                <span className="mt-1 block text-sm text-muted-foreground">{u.aim}</span>
              </span>
            </button>
          ))}
        </section>
      </div>
      <Link
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-5 py-4 hover:bg-muted"
        to="/musicas"
      >
        <span>Durante a música, clique em Partitura ou pressione M para ler acima da cascata.</span>
        <strong className="flex items-center gap-2 font-medium">
          Escolher música <ArrowRightIcon className="size-4" />
        </strong>
      </Link>
    </div>
  )
}
