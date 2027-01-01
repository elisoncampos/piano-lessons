import {Coach} from "@/components/teacher/coaching"
import { SkipForwardIcon, SlidersHorizontalIcon } from "lucide-react"
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { toast } from "sonner"

import { Segmented } from "@/components/music/segmented"
import { chordTarget } from "@/components/practice/chord-item"
import { ChordTarget } from "@/components/practice/chord-target"
import { ScaleRun } from "@/components/practice/scale-run"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  buildChord,
  buildScale,
  CHORD_TYPES,
  chordSymbol,
  formatNote,
  handStart,
  harmonize,
  inversionCount,
  romanSymbol,
  SCALE_TYPES,
  type Hand,
  type ScaleDirection,
} from "@/lib/music"
import { useFocusKeyboard } from "@/store/keyboard-view"
import { completed } from "@/store/journal"
import { useProgress } from "@/store/progress"
import { useSettings } from "@/store/settings"

const NATURALS = [0, 2, 4, 5, 7, 9, 11]
const ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]

const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]

interface Stats {
  correct: number
  assisted: number
  misses: number
  streak: number
  times: number[]
}
const emptyStats = (): Stats => ({ correct: 0, assisted: 0, misses: 0, streak: 0, times: [] })

function useStats(mode: string) {
  const [stats, setStats] = useState<Stats>(emptyStats)
  const best = useProgress((s) => s.bestStreak[mode] ?? 0)
  const recordStreak = useProgress((s) => s.recordStreak)
  useEffect(() => {
    if (stats.streak > best) recordStreak(mode, stats.streak)
  }, [stats.streak, best, mode, recordStreak])
  const hit = (ms?: number, assisted = false) => {
    // ScaleRun already records each complete scale, including quiz rounds.
    if (mode !== "scales" && !assisted) {
      completed({ kind: "quiz", title: mode === "degrees" ? "Treino de graus" : "Treino de acordes" })
    }
    setStats((s) => {
      if (assisted) return { ...s, assisted: s.assisted + 1, streak: 0 }
      const streak = s.streak + 1
      return { ...s, correct: s.correct + 1, streak, times: ms ? [...s.times, ms].slice(-30) : s.times }
    })
  }
  const miss = () => setStats((s) => ({ ...s, misses: s.misses + 1, streak: 0 }))
  const breakStreak = () => setStats((s) => ({ ...s, streak: 0 }))
  return { stats, best, hit, miss, breakStreak, reset: () => setStats(emptyStats()) }
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function StatsLine({ stats, best }: { stats: Stats; best: number }) {
  const avg = stats.times.length ? stats.times.reduce((a, b) => a + b, 0) / stats.times.length / 1000 : null
  const parts = [
    stats.assisted ? stats.correct + " sem ajuda" : plural(stats.correct, "acerto", "acertos"),
    ...(stats.assisted ? [stats.assisted + " com ajuda"] : []),
    plural(stats.misses, "erro", "erros"),
    `sequência ${stats.streak}${best ? ` (recorde ${best})` : ""}`,
  ]
  if (avg != null) {
    const locale = typeof document !== "undefined" && document.documentElement.lang?.startsWith("en") ? "en-US" : "pt-BR"
    const seconds = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(avg)
    parts.push(locale === "en-US" ? `${seconds}s average` : `${seconds}s em média`)
  }
  return <div className="grid gap-3"><p className="text-center text-lg text-muted-foreground tabular-nums">{parts.join(" · ")}</p>
    <Coach tip={stats.streak>=3?"Você acertou três ou mais em sequência. Aumente a variedade em Ajustes.":stats.misses||stats.assisted?"Observe a próxima posição antes de pedir uma dica. Tente de novo devagar.":"Vamos ver o que você lembra. Tente responder antes de revelar as teclas."}/></div>
}

/** "Ajustes" button + popover, so the exercise stays in focus. */
function QuizSettings({ summary, hint, children }: { summary: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 text-base text-muted-foreground">
      <span className="min-w-0 truncate">{summary}</span>
      <Popover>
        <PopoverTrigger
          render={
            <Button variant="ghost" size="lg" className="text-base">
              <SlidersHorizontalIcon data-icon="inline-start" /> Ajustes
            </Button>
          }
        />
        <PopoverContent align="end" className="w-[22rem] gap-4">
          <PopoverHeader>
            <PopoverTitle>Ajustes do treino</PopoverTitle>
            {hint && <PopoverDescription>{hint}</PopoverDescription>}
          </PopoverHeader>
          {children}
        </PopoverContent>
      </Popover>
    </div>
  )
}

const rootsText = (r: "naturals" | "all") => (r === "naturals" ? "só tônicas nas teclas brancas" : "todas as tônicas")

function MultiToggle({
  value,
  onChange,
  options,
}: {
  value: string[]
  onChange: (v: string[]) => void
  options: { value: string; label: ReactNode }[]
}) {
  return (
    <ToggleGroup
      multiple
      value={value}
      onValueChange={(v) => v.length && onChange(v as string[])}
      variant="outline"
      size="sm"
      spacing={1}
      className="flex-wrap"
    >
      {options.map((o) => (
        <ToggleGroupItem
          key={o.value}
          value={o.value}
          className="duration-300 active:scale-95 aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90"
        >
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </div>
  )
}

let roundSeq = 0
const nextId = () => ++roundSeq

/** Holds quiz settings + the current random round; changing settings starts a new round. */
function useQuiz<C, R>(initial: C, gen: (cfg: C, prev?: R) => R) {
  const [state, setState] = useState(() => ({ cfg: initial, round: gen(initial), id: nextId() }))
  const started = useRef(0)
  useEffect(() => {
    started.current = performance.now()
  }, [state.id])
  return {
    cfg: state.cfg,
    round: state.round,
    id: state.id,
    elapsed: () => performance.now() - started.current,
    next: () => setState((st) => ({ ...st, round: gen(st.cfg, st.round), id: nextId() })),
    setCfg: (patch: Partial<C>) =>
      setState((st) => {
        const cfg = { ...st.cfg, ...patch }
        return { cfg, round: gen(cfg, st.round), id: nextId() }
      }),
  }
}

// ---------------------------------------------------------------- chords

const QUIZ_CHORDS = ["maj", "min", "dim", "aug", "sus2", "sus4", "maj7", "7", "m7", "m7b5", "dim7", "6", "m6", "add9"]

interface ChordCfg {
  types: string[]
  roots: "naturals" | "all"
  inv: "any" | "root" | "ask"
}
interface ChordRound {
  rootPc: number
  typeId: string
  inversion: number | null
}

function genChord(cfg: ChordCfg, prev?: ChordRound): ChordRound {
  for (;;) {
    const typeId = pick(cfg.types)
    const rootPc = pick(cfg.roots === "naturals" ? NATURALS : ALL)
    const n = inversionCount(buildChord(rootPc, typeId).type)
    const inversion = cfg.inv === "any" ? null : cfg.inv === "root" ? 0 : Math.floor(Math.random() * n)
    if (!prev || rootPc !== prev.rootPc || typeId !== prev.typeId) return { rootPc, typeId, inversion }
  }
}

function ChordQuiz() {
  const { notation, chordStyle } = useSettings()
  const quiz = useQuiz<ChordCfg, ChordRound>({ types: ["maj", "min"], roots: "all", inv: "any" }, genChord)
  const { cfg, round, next } = quiz
  const { stats, best, hit, miss, breakStreak } = useStats("chords")

  const item = useMemo(
    () => chordTarget(buildChord(round.rootPc, round.typeId), chordStyle, notation, { inversion: round.inversion }),
    [round, chordStyle, notation]
  )

  const typeNames = cfg.types.map((id) => CHORD_TYPES.find((t) => t.id === id)?.name ?? id)
  return (
    <div className="flex flex-col gap-4">
      <QuizSettings
        summary={`Acordes: ${typeNames.join(", ")} · ${rootsText(cfg.roots)}`}
        hint="Acerte o acorde e solte as teclas para ir ao próximo."
      >
        <Field label="Tipos de acorde">
          <MultiToggle
            value={cfg.types}
            onChange={(types) => quiz.setCfg({ types })}
            options={QUIZ_CHORDS.map((id) => ({
              value: id,
              label: chordSymbol(buildChord(0, id), chordStyle, notation),
            }))}
          />
        </Field>
        <Field label="Tônicas">
          <Segmented
            value={cfg.roots}
            onChange={(roots) => quiz.setCfg({ roots })}
            options={[
              { value: "naturals", label: "Só teclas brancas" },
              { value: "all", label: "Todas as 12" },
            ]}
          />
        </Field>
        <Field label="Posição">
          <Segmented
            value={cfg.inv}
            onChange={(inv) => quiz.setCfg({ inv })}
            options={[
              { value: "any", label: "Qualquer" },
              { value: "root", label: "Fundamental" },
              { value: "ask", label: "Inversões" },
            ]}
          />
        </Field>
      </QuizSettings>
      <ChordTarget
        key={quiz.id}
        {...item}
        onSuccess={(assisted) => hit(quiz.elapsed(), assisted)}
        onMiss={miss}
        onAdvance={next}
        actions={
          <Button
            variant="ghost"
            size="xl"
            onClick={() => {
              breakStreak()
              next()
            }}
          >
            <SkipForwardIcon data-icon="inline-start" /> Pular
          </Button>
        }
      />
      <StatsLine stats={stats} best={best} />
    </div>
  )
}

// ---------------------------------------------------------------- scales

const QUIZ_SCALES = ["major", "minor", "harmonic-minor", "melodic-minor", "major-pentatonic", "minor-pentatonic", "blues", "dorian", "mixolydian"]

interface ScaleCfg {
  types: string[]
  roots: "naturals" | "all"
  direction: ScaleDirection
}
interface ScaleRound {
  rootPc: number
  scaleId: string
}

function genScale(cfg: ScaleCfg, prev?: ScaleRound): ScaleRound {
  for (;;) {
    const r = { rootPc: pick(cfg.roots === "naturals" ? NATURALS : ALL), scaleId: pick(cfg.types) }
    if (!prev || r.rootPc !== prev.rootPc || r.scaleId !== prev.scaleId) return r
  }
}

function ScaleQuiz() {
  const { notation } = useSettings()
  const quiz = useQuiz<ScaleCfg, ScaleRound>({ types: ["major"], roots: "naturals", direction: "up" }, genScale)
  const { cfg, round, next } = quiz
  const { stats, best, hit, breakStreak } = useStats("scales")

  const scale = useMemo(() => buildScale(round.rootPc, round.scaleId), [round])
  const [hand, setHand] = useState<Hand>("right")
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const scaleName = (id: string) => SCALE_TYPES.find((x) => x.id === id)!.name.replace(/ \(.*\)/, "")
  return (
    <div className="flex flex-col gap-4">
      <QuizSettings
        summary={`Escalas: ${cfg.types.map((id) => scaleName(id).toLowerCase()).join(", ")} · ${rootsText(cfg.roots)}`}
        hint="Só contam como acerto as escalas tocadas do começo ao fim sem nenhum erro."
      >
        <Field label="Escalas">
          <MultiToggle
            value={cfg.types}
            onChange={(types) => quiz.setCfg({ types })}
            options={QUIZ_SCALES.map((id) => ({ value: id, label: scaleName(id) }))}
          />
        </Field>
        <Field label="Tônicas">
          <Segmented
            value={cfg.roots}
            onChange={(roots) => quiz.setCfg({ roots })}
            options={[
              { value: "naturals", label: "Só teclas brancas" },
              { value: "all", label: "Todas as 12" },
            ]}
          />
        </Field>
        <Field label="Direção">
          <Segmented
            value={cfg.direction}
            onChange={(direction) => quiz.setCfg({ direction })}
            options={[
              { value: "up", label: "Subindo" },
              { value: "down", label: "Descendo" },
              { value: "updown", label: "Sobe e desce" },
            ]}
          />
        </Field>
        <Field label="Mão">
          <Segmented
            value={hand}
            onChange={setHand}
            options={[
              { value: "right", label: "Direita" },
              { value: "left", label: "Esquerda" },
            ]}
          />
        </Field>
      </QuizSettings>
      <div className="flex flex-col gap-5 rounded-xl border p-6">
        <div className="flex items-start justify-between gap-2">
          <div className="text-5xl font-semibold tracking-tight">
            {formatNote(scale.root, notation)} <span className="text-3xl">{scale.type.suffix}</span>
          </div>
          <Button
            variant="ghost"
            size="xl"
            onClick={() => {
              breakStreak()
              next()
            }}
          >
            <SkipForwardIcon data-icon="inline-start" /> Pular
          </Button>
        </div>
        <ScaleRun
          key={quiz.id}
          scale={scale}
          direction={cfg.direction}
          hand={hand}
          suggest={handStart(scale.rootPc, hand)}
          onComplete={(errors) => {
            if (errors === 0) hit(quiz.elapsed())
            else breakStreak()
            toast.success(errors === 0 ? "Perfeito!" : `Completa com ${errors} erro${errors > 1 ? "s" : ""}`)
            timer.current = window.setTimeout(next, 1200)
          }}
        />
      </div>
      <StatsLine stats={stats} best={best} />
    </div>
  )
}

// ---------------------------------------------------------------- degrees

interface DegreeCfg {
  keyType: "major" | "minor" | "harmonic-minor"
  size: "3" | "4"
  roots: "naturals" | "all"
}
interface DegreeRound {
  rootPc: number
  degree: number
}

function genDegree(cfg: DegreeCfg, prev?: DegreeRound): DegreeRound {
  for (;;) {
    const r = { rootPc: pick(cfg.roots === "naturals" ? NATURALS : ALL), degree: Math.floor(Math.random() * 7) }
    if (!prev || r.rootPc !== prev.rootPc || r.degree !== prev.degree) return r
  }
}

function DegreeQuiz() {
  const { notation, chordStyle } = useSettings()
  const quiz = useQuiz<DegreeCfg, DegreeRound>({ keyType: "major", size: "3", roots: "naturals" }, genDegree)
  const { cfg, round } = quiz
  const { keyType, size } = cfg
  const [revealedId, setRevealedId] = useState<number | null>(null)
  const revealed = revealedId === quiz.id
  const next = quiz.next
  const { stats, best, hit, miss, breakStreak } = useStats("degrees")

  const scale = useMemo(() => buildScale(round.rootPc, keyType), [round, keyType])
  const dc = useMemo(() => harmonize(round.rootPc, keyType, Number(size) as 3 | 4)![round.degree], [round, keyType, size])
  const symbol = chordSymbol(dc.chord, chordStyle, notation)
  const keyName = `${formatNote(scale.root, notation)} ${scale.type.suffix}`
  const item = useMemo(
    () =>
      chordTarget(dc.chord, chordStyle, notation, {
        prompt: romanSymbol(dc, chordStyle),
        caption: revealed ? `em ${keyName} = ${symbol}` : `em ${keyName}`,
      }),
    [dc, chordStyle, notation, revealed, keyName, symbol]
  )

  const keyTypeText = { major: "maior", minor: "menor natural", "harmonic-minor": "menor harmônica" }[keyType]
  return (
    <div className="flex flex-col gap-4">
      <QuizSettings
        summary={`Tons ${keyTypeText === "maior" ? "maiores" : keyTypeText} · ${size === "3" ? "acordes de 3 notas" : "acordes de 4 notas"} · ${rootsText(cfg.roots)}`}
        hint="Pense primeiro: qual nota da escala é esse grau? Depois monte o acorde pulando uma nota da escala de cada vez."
      >
        <Field label="Tonalidade">
          <Segmented
            value={keyType}
            onChange={(keyType) => quiz.setCfg({ keyType })}
            options={[
              { value: "major", label: "Maior" },
              { value: "minor", label: "Menor natural" },
              { value: "harmonic-minor", label: "Menor harm." },
            ]}
          />
        </Field>
        <Field label="Acordes">
          <Segmented
            value={size}
            onChange={(size) => quiz.setCfg({ size })}
            options={[
              { value: "3", label: "3 notas" },
              { value: "4", label: "4 notas" },
            ]}
          />
        </Field>
        <Field label="Tônicas">
          <Segmented
            value={cfg.roots}
            onChange={(roots) => quiz.setCfg({ roots })}
            options={[
              { value: "naturals", label: "Só teclas brancas" },
              { value: "all", label: "Todas as 12" },
            ]}
          />
        </Field>
      </QuizSettings>
      <ChordTarget
        key={quiz.id}
        {...item}
        onSuccess={(assisted) => {
          hit(quiz.elapsed(), assisted || revealed)
          toast.success(`${romanSymbol(dc, chordStyle)} de ${keyName} = ${symbol}`)
        }}
        onMiss={miss}
        onAdvance={next}
        actions={
          <>
            <Button variant="ghost" size="xl" onClick={() => setRevealedId(quiz.id)} disabled={revealed}>
              Revelar acorde
            </Button>
            <Button
              variant="ghost"
              size="xl"
              onClick={() => {
                breakStreak()
                next()
              }}
            >
              <SkipForwardIcon data-icon="inline-start" /> Pular
            </Button>
          </>
        }
      />
      <StatsLine stats={stats} best={best} />
    </div>
  )
}

type QuizKind = "chords" | "scales" | "degrees"

const QUIZ_INTRO: Record<QuizKind, string> = {
  chords: "Aparece um acorde, você toca. Ninguém está cronometrando: vale mais acertar devagar do que errar rápido.",
  scales: "Aparece uma escala, você toca nota por nota. O teclado mostra a próxima tecla e o dedo.",
  degrees: "Aparece um grau, como o V de Sol maior, e você descobre e toca o acorde. É o treino que mais ajuda a tirar música de ouvido.",
}

export function PracticePage() {
  const [tab, setTab] = useState<QuizKind>("chords")
  useFocusKeyboard()
  return (
    <div className="page-enter mx-auto flex max-w-3xl flex-col gap-8 px-6 py-8">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-4xl font-semibold tracking-tight">Treino</h1>
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: "chords", label: "Acordes" },
              { value: "scales", label: "Escalas" },
              { value: "degrees", label: "Graus" },
            ]}
            size="lg"
            aria-label="Tipo de treino"
          />
        </div>
        <p key={tab} className="max-w-prose animate-in text-xl text-muted-foreground duration-300 fade-in">
          {QUIZ_INTRO[tab]}
        </p>
      </div>
      {/* switching the kind of drill slides the new one in */}
      <div key={tab} className="animate-in duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] fade-in slide-in-from-bottom-4">
        {tab === "chords" && <ChordQuiz />}
        {tab === "scales" && <ScaleQuiz />}
        {tab === "degrees" && <DegreeQuiz />}
      </div>
    </div>
  )
}
