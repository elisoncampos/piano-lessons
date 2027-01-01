import { track } from "@/lib/analytics"
import { ArrowLeftIcon, ListIcon, ListMusicIcon, PauseIcon, PlayIcon, RotateCcwIcon } from "lucide-react"
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"

import { ScoreRoll } from "@/components/music/score-roll"
import { TeacherLink } from "@/components/teacher/goal-picker"
import { TutorToggle } from "@/components/piano/tutor/tutor-toggle"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { useHotkey } from "@/hooks/use-hotkey"
import { useSongGame } from "@/hooks/use-song-game"
import { useLocale, useMessages, useT } from "@/i18n"
import { cn } from "@/lib/utils"
import type { Fx, GameMode, GameNote, GameResult, GameSnapshot, GameStatus, Grade, SongGame } from "@/lib/game/song-game"
import { FINGER_NAMES } from "@/lib/music/fingering"
import type { Hands, MelodyNote, Piece } from "@/lib/music/melody"
import { formatNote, joinList, mod12, neutralSpelling, type Notation } from "@/lib/music"
import { useBareDock } from "@/store/keyboard-view"
import { useSettings } from "@/store/settings"
import { scoreKey, useSongs } from "@/store/songs"
import { recordGuided } from "@/store/teacher"
import { GradeLetter } from "./badges"
import { Counter } from "./counter"
import { KEYS, KeyCap } from "./hotkeys"
import { HAND_LABEL, MODES } from "./modes"
import { ENTER, delay, reducedMotion, usePop } from "@/lib/motion"
import { NoteHighway } from "./note-highway"

const name = (m: number, notation: Notation) => formatNote(neutralSpelling(mod12(m)), notation)
const DARK_GHOST = "text-zinc-300 hover:bg-white/10 hover:text-white"

/** "Mi com o médio (3)", "Dó e Sol juntos", "Dó na esquerda, Mi na direita" */
function stepText(notes: GameNote[], shift: number, notation: Notation, hands: Hands) {
  if (notes.length === 1) {
    const n = notes[0]
    const finger = n.finger ? ` com o ${FINGER_NAMES[n.finger]} (${n.finger})` : ""
    const hand = hands === "both" ? (n.hand === "left" ? ", mão esquerda" : ", mão direita") : ""
    return `${name(n.midi + shift, notation)}${finger}${hand}`
  }
  const names = (ns: GameNote[]) => joinList(ns.map((n) => name(n.midi + shift, notation)))
  const left = notes.filter((n) => n.hand === "left")
  const right = notes.filter((n) => n.hand === "right")
  if (left.length && right.length) return `${names(left)} na esquerda, ${names(right)} na direita`
  return `${names(notes)}, juntos`
}

/** A menu over the stage, kept up while it animates away. */
interface Screen {
  status: GameStatus
  result: GameResult | null
  closing: boolean
}

/**
 * The song being played, and nothing else: the falling notes over the keyboard,
 * a slim HUD on top, judgments and combo in the middle. How to play it
 * (mode, hands, tempo) is chosen before, on the song list.
 */
export function GameStage({
  piece,
  notes,
  hands,
  mode,
  speed,
  metronome,
  sheet,
  onToggleSheet,
  autostart = false,
  onMode,
  onSpeed,
  onExit,
  className,
}: {
  piece: Piece
  notes: MelodyNote[]
  hands: Hands
  mode: GameMode
  speed: number
  metronome: boolean
  /** start right away (the player just pressed "Jogar") */
  autostart?: boolean
  sheet: boolean
  onToggleSheet: () => void
  onMode: (m: GameMode) => void
  onSpeed: (s: number) => void
  /** back to the song list */
  onExit: () => void
  className?: string
}) {
  const notation = useSettings((s) => s.notation)
  const scoreFrame = useRef<(() => void) | null>(null)
  const sheetLabel = sheet ? "Ocultar partitura" : "Mostrar partitura"
  const grandStaff = useMemo(() => notes.some((n) => n.hand !== notes[0].hand), [notes])
  const [record, setRecord] = useState<{ isNew: boolean; best: number | null }>({ isNew: false, best: null })

  const finish = useCallback(
    (r: GameResult, game: SongGame) => {
      if (!r.full || r.mode === "listen") return setRecord({ isNew: false, best: null })
      const { record: saveErrors, saveScore, scores } = useSongs.getState()
      const errors = r.mode === "rhythm" ? r.miss + r.wrong : r.errors
      saveErrors(piece.id, errors)
      recordGuided({ kind: "song", id: piece.id, hands }, "Músicas · " + MODES[r.mode].label, game.observations, {
        piece, firstMidi: game.steps[0]?.[0]?.midi + game.shift, result: { errors, accuracy: r.accuracy },
      })
      const key = scoreKey(piece.id, r.mode, hands, speed)
      const before = scores[key]
      const isNew = saveScore(key, { score: r.score, grade: r.grade, accuracy: r.accuracy, maxCombo: r.maxCombo, at: Date.now() })
      setRecord({ isNew: isNew && before != null, best: isNew ? r.score : (before?.score ?? null) })
    },
    [piece, hands, speed]
  )

  const { game, snap } = useSongGame({ notes, hands, mode, bpm: piece.bpm, meter: piece.meter, speed, metronome, onFinish: finish })
  useBareDock()

  const previous = useRef({ game, status: "idle" as typeof snap.status })
  useEffect(() => {
    const last = previous.current
    if (snap.status === "playing" && (last.game !== game || last.status === "idle" || last.status === "done")) {
      track({ name: "song_start", hands, mode })
    }
    previous.current = { game, status: snap.status }
  }, [game, snap.status, hands, mode])

  const auto = useRef(autostart)
  useEffect(() => {
    if (auto.current) game.play()
  }, [game])

  // M is outside the piano mapping. It also works while the player holds a chord.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.target instanceof Element && e.target.closest("input, textarea, select, [role=slider]")) return
      if (e.code === "KeyM" && game.currentStatus !== "done") {
        e.preventDefault()
        onToggleSheet()
      } else if (e.code === "Space") {
        e.preventDefault()
        game.toggle()
      } else if (e.code === "Escape" && (game.currentStatus === "playing" || game.currentStatus === "paused")) {
        e.preventDefault()
        game.toggle()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [game, onToggleSheet])

  const retryIcon = useRef<SVGSVGElement>(null)
  const retry = () => {
    if (!reducedMotion())
      retryIcon.current?.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(-360deg)" }], {
        duration: 560,
        easing: "cubic-bezier(0.16, 1, 0.3, 1)",
      })
    game.restart()
    game.play()
  }
  // R starts over from anywhere: mid-song, paused or on the results
  const canRetry = snap.status !== "idle"
  const rDown = useHotkey(KEYS.restart.code, canRetry && retry) && canRetry
  const bars = Math.max(1, Math.ceil((game.end - 1e-6) / piece.meter))
  const firstBar = piece.firstBar ?? 0
  const bpm = Math.round(piece.bpm * speed)

  // the menus (start, pause, results) show while the music is stopped, and fade away once it plays
  // (straight in from "Jogar", the start menu is skipped altogether)
  const open = snap.status !== "playing" && !(autostart && snap.status === "idle")
  const [screen, setScreen] = useState<Screen | null>(null)
  if (open && (screen?.status !== snap.status || screen.result !== snap.result || screen.closing)) {
    setScreen({ status: snap.status, result: snap.result, closing: false })
  } else if (!open && screen && !screen.closing) {
    setScreen({ ...screen, closing: true })
  }

  return (
    <div
      // always dark, like the keyboard under it: "dark" gives its buttons the dark theme too
      className={cn(
        "dark relative isolate min-h-0 flex-1 overflow-hidden bg-zinc-900 text-zinc-100 select-none dark:bg-zinc-950",
        className
      )}
    >
      <div className="absolute inset-0 flex flex-col">
        <div
          className={cn(
            "mx-2 shrink-0 overflow-hidden rounded-xl motion-safe:transition-[height,margin] motion-safe:duration-200 sm:mx-4",
            sheet ? "mt-[68px] ring-1 ring-white/10 sm:mt-[74px]" : "h-0",
            sheet && mode === "rhythm" && "mt-20 sm:mt-20",
            sheet && (grandStaff ? "h-[clamp(112px,30%,210px)]" : "h-[clamp(78px,20%,126px)]")
          )}
        >
          {sheet && (
            <ScoreRoll
              notes={game.notes}
              meter={piece.meter}
              firstBar={firstBar}
              game={game}
              frameRef={scoreFrame}
              roll={false}
              className="h-full"
            />
          )}
        </div>
        <div className="relative min-h-0 flex-1">
          <NoteHighway game={game} notation={notation} scoreFrame={scoreFrame} className="animate-in duration-1000 fade-in" />
          {mode === "wait" && snap.status === "playing" && (
            <WaitHint game={game} snap={snap} hands={hands} notation={notation} sheet={sheet} />
          )}
          {mode !== "listen" && snap.status === "playing" && (
            <Center snap={snap} rhythm={mode === "rhythm"} beatMs={60000 / (piece.bpm * speed)} />
          )}
        </div>
      </div>
      <SeekBar game={game} bars={bars} firstBar={firstBar} />

      {/* HUD: the song on the left, the score on the right */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 px-2 pt-3 sm:px-4">
        <div className={cn(ENTER, "pointer-events-auto flex min-w-0 items-center gap-1.5 slide-in-from-top-3")} style={delay(200)}>
          <Button variant="ghost" size="icon-lg" className={DARK_GHOST} aria-label="Voltar para a lista de músicas" onClick={onExit}>
            <ArrowLeftIcon />
          </Button>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-semibold">{piece.title}</p>
            <p className="truncate text-xs text-zinc-400">
              {MODES[mode].label} · {HAND_LABEL[hands]} · {bpm} BPM{metronome ? " · metrônomo" : ""}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-start gap-1">
          {mode === "rhythm" ? <ScoreHud snap={snap} /> : mode === "wait" ? <WaitProgress snap={snap} total={game.steps.length} /> : null}
          <div className="pointer-events-auto flex flex-col items-end">
            <div className="flex items-center">
              <Button
                variant="ghost"
                size="sm"
                aria-label={sheetLabel}
                aria-keyshortcuts="M"
                aria-pressed={sheet}
                title={sheetLabel + " (M)"}
                disabled={snap.status === "done"}
                onClick={onToggleSheet}
                className={cn(
                  DARK_GHOST,
                  "relative h-9 gap-1.5 rounded-lg px-2 aria-pressed:bg-amber-400/15 aria-pressed:text-amber-300 max-sm:size-9",
                  snap.status !== "done" && "z-20"
                )}
              >
                <ListMusicIcon className="size-4" />
                <span className="max-sm:hidden">Partitura</span>
                <KeyCap size="sm" className="max-sm:hidden">M</KeyCap>
              </Button>
              <TutorToggle compact />
              <Button
                variant="ghost"
                size="icon-lg"
                className={cn(DARK_GHOST, "relative data-[hotkey=down]:translate-y-px data-[hotkey=down]:bg-white/10")}
                aria-label="Recomeçar"
                aria-keyshortcuts="R"
                data-hotkey={rDown ? "down" : undefined}
                disabled={!canRetry}
                onClick={retry}
              >
                <RotateCcwIcon ref={retryIcon} className="transition-transform duration-300 group-hover/button:-rotate-45" />
                <KeyCap size="sm" pressed={rDown} className="absolute -right-0.5 -bottom-0.5 h-4 min-w-4 rounded-[4px] px-0.5 text-[10px]">
                  R
                </KeyCap>
              </Button>
              <Button
                variant="ghost"
                size="icon-lg"
                className={DARK_GHOST}
                aria-label={snap.status === "playing" ? "Pausar" : "Tocar"}
                disabled={snap.status === "done"}
                onClick={() => game.toggle()}
              >
                {snap.status === "playing" ? (
                  <PauseIcon key="pause" className="animate-in duration-200 fade-in zoom-in-50" />
                ) : (
                  <PlayIcon key="play" className="animate-in duration-200 fade-in zoom-in-50" />
                )}
              </Button>
            </div>
            {snap.bar > 0 && (
              <span className="pr-2 text-[11px] text-zinc-500 tabular-nums max-sm:hidden">
                compasso {firstBar + Math.min(snap.bar, bars)}/{firstBar + bars}
              </span>
            )}
          </div>
        </div>
      </div>

      {screen && (
        <Overlay closing={screen.closing} onClosed={() => setScreen(null)}>
          {screen.status === "done" && screen.result ? (
            <Results
              study={<TeacherLink goal={{kind:"song",id:piece.id,hands}}/>}
              title={piece.title}
              result={screen.result}
              record={record}
              bpm={piece.bpm}
              speed={speed}
              onAgain={() => game.play()}
              againKey={rDown}
              onMode={onMode}
              onSpeed={(s) => {
                onSpeed(s)
                game.setSpeed(s)
                retry()
              }}
              onExit={onExit}
            />
          ) : screen.status === "paused" ? (
            <PauseMenu onResume={() => game.play()} onRetry={retry} retryKey={rDown} onExit={onExit} />
          ) : (
            <Start game={game} mode={mode} hands={hands} />
          )}
        </Overlay>
      )}
    </div>
  )
}

function Overlay({ closing, onClosed, children }: { closing: boolean; onClosed: () => void; children: ReactNode }) {
  return (
    <div
      inert={closing}
      className={cn(
        "absolute inset-0 z-10 flex items-center justify-center overflow-y-auto bg-zinc-950/70 p-4 backdrop-blur-[3px]",
        closing
          ? "pointer-events-none animate-out duration-200 fade-out zoom-out-[1.02] fill-mode-forwards"
          : "animate-in duration-300 fade-in"
      )}
      onAnimationEnd={(e) => {
        if (closing && e.target === e.currentTarget) onClosed()
      }}
    >
      {children}
    </div>
  )
}

// ------------------------------------------------------------------ HUD

function ScoreHud({ snap }: { snap: GameSnapshot }) {
  const multRef = usePop<HTMLSpanElement>(
    snap.multiplier,
    [
      { transform: "scale(0.6) rotate(-8deg)", opacity: 0 },
      { transform: "scale(1.35) rotate(4deg)", opacity: 1, offset: 0.5 },
      { transform: "none", opacity: 1 },
    ],
    520
  )
  return (
    <div className="flex flex-col items-end pr-1 leading-none">
      <Counter
        value={snap.score}
        duration={350}
        className="text-3xl font-bold tracking-tight tabular-nums [text-shadow:0_2px_12px_rgba(0,0,0,0.6)]"
      />
      <span className="mt-1 flex items-center gap-2 text-xs text-zinc-400 tabular-nums">
        <Counter value={snap.accuracy} format="pct1" duration={300} />
        <span
          ref={multRef}
          className={cn(
            "rounded px-1.5 py-0.5 text-xs font-bold transition-colors duration-300",
            snap.multiplier > 1 ? "bg-amber-400 text-amber-950" : "bg-white/10 text-zinc-400"
          )}
        >
          ×{snap.multiplier}
        </span>
      </span>
    </div>
  )
}

const JUDGMENT_CLS: Partial<Record<Fx["kind"], string>> = {
  perfect: "text-amber-300 [text-shadow:0_0_24px_rgba(252,211,77,0.55)]",
  good: "text-sky-300 [text-shadow:0_0_24px_rgba(125,211,252,0.45)]",
  miss: "text-rose-400 [text-shadow:0_0_24px_rgba(251,113,133,0.45)]",
  wrong: "text-rose-400 [text-shadow:0_0_24px_rgba(251,113,133,0.45)]",
}

/** The middle of the screen: the count-in, then how each note went and the combo. */
function Center({ snap, rhythm, beatMs }: { snap: GameSnapshot; rhythm: boolean; beatMs: number }) {
  const m = useMessages()
  const judgmentText: Partial<Record<Fx["kind"], string>> = {
    perfect: m.game.perfect,
    good: m.game.good,
    miss: m.game.miss,
    wrong: m.game.miss,
  }
  const comboRef = usePop<HTMLSpanElement>(snap.combo, [{ transform: "scale(1.18)" }, { transform: "scale(1)" }], 200)
  // a combo worth showing that breaks falls away, in red
  const [combo, setCombo] = useState({ last: snap.combo, broken: 0, seq: 0 })
  if (combo.last !== snap.combo) {
    const broke = snap.combo === 0 && combo.last >= 4
    setCombo({ last: snap.combo, broken: broke ? combo.last : combo.broken, seq: broke ? combo.seq + 1 : combo.seq })
  }
  const kind = rhythm && snap.last ? snap.last.kind : undefined
  const judgment = kind && judgmentText[kind] ? { text: judgmentText[kind]!, cls: JUDGMENT_CLS[kind]! } : undefined
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[26%] flex flex-col items-center gap-1 text-center">
      {snap.countIn != null ? (
        // one number a beat: it lands on the beat and fades before the next
        <span
          key={snap.countIn}
          className="animate-count-pop text-8xl font-black text-white/90 tabular-nums [text-shadow:0_4px_30px_rgba(0,0,0,0.6)]"
          style={{ animationDuration: `${Math.round(beatMs)}ms` }}
        >
          {snap.countIn}
        </span>
      ) : (
        <>
          {judgment && snap.last && <Judgment key={snap.last.seq} text={judgment.text} cls={judgment.cls} />}
          {rhythm && (
            <span className="relative flex h-[4.75rem] w-48 justify-center">
              {snap.combo >= 4 ? (
                <span ref={comboRef} className="flex animate-in flex-col items-center leading-none duration-200 fade-in zoom-in-75">
                  <span className="text-6xl font-black text-white/85 tabular-nums [text-shadow:0_4px_24px_rgba(0,0,0,0.6)]">
                    {snap.combo}
                  </span>
                  <span className="mt-1 text-xs font-bold tracking-[0.3em] text-white/50 uppercase">combo</span>
                </span>
              ) : (
                combo.seq > 0 && (
                  <span key={combo.seq} aria-hidden className="absolute top-0 animate-combo-break text-6xl leading-none font-black text-rose-400/80 tabular-nums">
                    {combo.broken}
                  </span>
                )
              )}
            </span>
          )}
        </>
      )}
    </div>
  )
}

function Judgment({ text, cls }: { text: string; cls: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    if (reducedMotion()) return
    ref.current?.animate(
      [
        { transform: "scale(1.45)", opacity: 0 },
        { transform: "scale(1)", opacity: 1, offset: 0.16 },
        { transform: "scale(1)", opacity: 1, offset: 0.62 },
        { transform: "scale(0.96)", opacity: 0 },
      ],
      { duration: 720, easing: "ease-out", fill: "forwards" }
    )
  }, [])
  return (
    <span ref={ref} className={cn("text-3xl font-black tracking-wide uppercase italic sm:text-4xl", cls)}>
      {text}
    </span>
  )
}

/** Wait mode: how far along, with a bump on each step and a shake on each mistake. */
function WaitProgress({ snap, total }: { snap: GameSnapshot; total: number }) {
  const stepRef = usePop<HTMLSpanElement>(
    snap.stepIndex,
    [{ transform: "scale(1.3)", color: "#6ee7b7" }, { transform: "none" }],
    360
  )
  const errRef = usePop<HTMLSpanElement>(
    snap.errors,
    [{ transform: "translateX(-4px)" }, { transform: "translateX(4px)" }, { transform: "translateX(-2px)" }, { transform: "none" }],
    320
  )
  return (
    <p className="pt-0.5 pr-1 text-right text-sm text-zinc-400 tabular-nums">
      <span ref={stepRef} className="inline-block origin-right text-2xl font-bold text-zinc-100">
        {Math.min(snap.stepIndex, total)}
      </span>
      /{total}
      <span ref={errRef} className={cn("block text-xs text-rose-400 transition-opacity duration-300", snap.errors ? "opacity-100" : "opacity-0")}>
        {snap.errors} erro{snap.errors === 1 ? "" : "s"}
      </span>
    </p>
  )
}

/** Wait mode: what to play now, or what went wrong. */
function WaitHint({ game, snap, hands, notation, sheet }: { game: SongGame; snap: GameSnapshot; hands: Hands; notation: Notation; sheet: boolean }) {
  const step = game.steps[snap.stepIndex]
  if (!step) return null
  const shift = snap.offset ?? 0
  const show = snap.waiting || snap.wrongMidi != null
  return (
    <div
      role="status"
      className={cn(
        "pointer-events-none absolute inset-x-0 top-20 flex justify-center px-4 transition-[opacity,translate] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
        sheet && "top-2",
        show ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
      )}
    >
      <p
        // a new step eases in; a wrong key shakes the hint
        key={snap.wrongMidi != null ? `x${snap.errors}` : `s${snap.stepIndex}`}
        className={cn(
          "rounded-full px-4 py-1.5 text-center text-lg font-medium text-balance shadow-lg ring-1 transition-colors duration-300",
          sheet && "py-1 text-sm sm:text-base",
          snap.wrongMidi != null
            ? "animate-shake bg-rose-950/80 text-rose-100 ring-rose-400/30"
            : "animate-in bg-zinc-950/70 text-zinc-100 ring-white/10 duration-300 fade-in zoom-in-95"
        )}
      >
        {snap.wrongMidi != null
          ? `Esse foi o ${name(snap.wrongMidi, notation)}. ${step.length === 1 ? `Procure o ${name(step[0].midi + shift, notation)} aceso.` : "Procure as teclas acesas."}`
          : `${snap.stepIndex === 0 ? "Comece: " : "Agora: "}${stepText(step, shift, notation, hands)}`}
      </p>
    </div>
  )
}

/** A thin progress line on top; click or drag it to start from another bar. */
function SeekBar({ game, bars, firstBar }: { game: SongGame; bars: number; firstBar: number }) {
  const m = useMessages()
  const t = useT()
  const fill = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<number | null>(null)

  useEffect(() => {
    let raf = 0
    const frame = () => {
      const p = Math.max(0, Math.min(1, game.pos / Math.max(game.end, 1e-6)))
      if (fill.current) fill.current.style.transform = `scaleX(${p})`
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [game])

  const barAt = (clientX: number) => {
    const r = track.current!.getBoundingClientRect()
    return Math.max(0, Math.min(bars - 1, Math.floor(((clientX - r.left) / r.width) * bars)))
  }

  return (
    <div
      ref={track}
      role="slider"
      aria-label={m.game.measure}
      aria-valuemin={firstBar + 1}
      aria-valuemax={firstBar + bars}
      aria-valuenow={firstBar + Math.max(1, Math.floor(Math.max(0, game.pos) / game.meter) + 1)}
      tabIndex={-1}
      className="group absolute inset-x-0 top-0 z-[5] h-2.5 cursor-pointer"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        game.seekBar(barAt(e.clientX))
      }}
      onPointerMove={(e) => {
        setHover(barAt(e.clientX))
        if (e.buttons & 1) game.seekBar(barAt(e.clientX))
      }}
      onPointerLeave={() => setHover(null)}
    >
      <div className="absolute inset-x-0 top-0 h-1 bg-white/10 transition-[height] group-hover:h-1.5">
        <div ref={fill} className="h-full origin-left bg-amber-400" style={{ transform: "scaleX(0)" }} />
      </div>
      {hover != null && (
        <span
          className="pointer-events-none absolute top-3 -translate-x-1/2 animate-in rounded bg-zinc-800 px-1.5 py-0.5 text-xs whitespace-nowrap text-zinc-200 tabular-nums transition-[left] duration-150 ease-out fade-in zoom-in-95"
          style={{ left: `${((hover + 0.5) / bars) * 100}%` }}
        >
          {t("game.measureFrom", { n: firstBar + hover + 1 })}
        </span>
      )}
    </div>
  )
}

// ------------------------------------------------------------------ menus

function Start({ game, mode, hands }: { game: SongGame; mode: GameMode; hands: Hands }) {
  const m = useMessages()
  const hasLeft = game.notes.some((n) => n.hand === "left")
  const hasRight = game.notes.some((n) => n.hand === "right")
  const appPlays = hands !== "both" && game.notes.some((n) => !n.mine)
  return (
    <div className="flex max-w-md flex-col items-center gap-4 text-center">
      <span className={cn(ENTER, "relative zoom-in-50")}>
        <span aria-hidden className="absolute inset-0 animate-ping-soft rounded-full bg-amber-400/40" />
        <button
          type="button"
          autoFocus
          onClick={() => game.play()}
          aria-label={m.game.start}
          className="relative flex size-20 items-center justify-center rounded-full bg-amber-400 text-amber-950 shadow-[0_0_40px_-6px_rgba(251,191,36,0.8)] transition-[scale,background-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] outline-none hover:scale-110 hover:bg-amber-300 focus-visible:ring-4 focus-visible:ring-amber-200/60 active:scale-95"
        >
          <PlayIcon className="size-9 translate-x-0.5 fill-current" />
        </button>
      </span>
      <p className={cn(ENTER, "text-xl font-medium text-balance slide-in-from-bottom-2")} style={delay(100)}>
        {MODES[mode].long}
      </p>
      <ul className={cn(ENTER, "flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-zinc-300")} style={delay(170)}>
        {hasRight && hands !== "left" && (
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-sky-400" aria-hidden /> {m.common.rightHand}
          </li>
        )}
        {hasLeft && hands !== "right" && (
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-orange-400" aria-hidden /> {m.common.leftHand}
          </li>
        )}
        {appPlays && (
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-zinc-500" aria-hidden />
            {mode === "listen" ? m.game.otherHand : m.game.appPlaysOther}
          </li>
        )}
      </ul>
      <p className={cn(ENTER, "text-sm text-zinc-400 max-sm:hidden")} style={delay(240)}>
        <Kbd className="bg-zinc-800 text-zinc-200">{m.game.space}</Kbd> {m.game.spaceHintRest}
      </p>
    </div>
  )
}

function PauseMenu({
  onResume,
  onRetry,
  retryKey,
  onExit,
}: {
  onResume: () => void
  onRetry: () => void
  /** R is down */
  retryKey: boolean
  onExit: () => void
}) {
  const m = useMessages()
  return (
    <div className="flex w-full max-w-64 flex-col items-stretch gap-2 text-center">
      <p className={cn(ENTER, "pb-3 text-3xl font-black tracking-wide uppercase italic zoom-in-125")}>{m.game.paused}</p>
      <Button
        size="xl"
        autoFocus
        onClick={onResume}
        className={cn(ENTER, "bg-amber-400 font-bold text-amber-950 slide-in-from-bottom-2 hover:bg-amber-300")}
        style={delay(60)}
      >
        <PlayIcon data-icon="inline-start" className="fill-current" /> {m.game.resume}
      </Button>
      <Button size="xl" variant="outline" onClick={onRetry} aria-keyshortcuts="R" className={cn(ENTER, "slide-in-from-bottom-2")} style={delay(110)}>
        <RotateCcwIcon data-icon="inline-start" /> {m.game.restart}
        <KeyCap pressed={retryKey} className="ml-1">
          R
        </KeyCap>
      </Button>
      <Button size="xl" variant="ghost" className={cn(ENTER, DARK_GHOST, "slide-in-from-bottom-2")} style={delay(160)} onClick={onExit}>
        <ListIcon data-icon="inline-start" /> {m.game.pickAnother}
      </Button>
      <p className={cn(ENTER, "pt-2 text-sm text-zinc-500 max-sm:hidden")} style={delay(220)}>
        <Kbd className="bg-zinc-800 text-zinc-300">Esc</Kbd> {m.game.escHintRest}
      </p>
    </div>
  )
}

const GRADE_FLASH: Record<Grade, string> = {
  SS: "bg-amber-200/60",
  S: "bg-amber-300/50",
  A: "bg-emerald-400/40",
  B: "bg-sky-400/40",
  C: "bg-violet-400/40",
  D: "bg-rose-400/40",
}

const SPEED_STEP = 0.1
const clampSpeed = (s: number) => Math.round(Math.max(0.25, Math.min(1.5, s)) * 100) / 100

function Results({
  study,
  title,
  result,
  record,
  bpm,
  speed,
  onAgain,
  againKey,
  onMode,
  onSpeed,
  onExit,
}: {
  study: ReactNode
  title: string
  result: GameResult
  record: { isNew: boolean; best: number | null }
  bpm: number
  speed: number
  onAgain: () => void
  /** R (play again) is down */
  againKey: boolean
  onMode: (m: GameMode) => void
  onSpeed: (s: number) => void
  onExit: () => void
}) {
  const m = useMessages()
  const locale = useLocale()
  const tempo = (s: number) => `${Math.round(bpm * s)} BPM`
  const exit = (
    <Button size="xl" variant="ghost" className={DARK_GHOST} onClick={onExit}>
      <ListIcon data-icon="inline-start" /> {m.game.pickAnotherShort}
    </Button>
  )

  if (result.mode === "listen") {
    return (
      <div className="flex max-w-md flex-col items-center gap-5 text-center">
        <p className={cn(ENTER, "text-3xl font-black tracking-wide uppercase italic zoom-in-125")}>{m.game.yourTurn}</p>
        <p className={cn(ENTER, "text-lg text-zinc-300 slide-in-from-bottom-2")} style={delay(90)}>
          {m.game.yourTurnBody}
        </p>
        <div className={cn(ENTER, "flex flex-wrap justify-center gap-2 slide-in-from-bottom-2")} style={delay(170)}>
          <Button size="xl" autoFocus onClick={() => onMode("wait")} className="bg-amber-400 font-bold text-amber-950 hover:bg-amber-300">
            {m.game.playWait}
          </Button>
          <Button size="xl" variant="outline" onClick={onAgain} aria-keyshortcuts="R">
            {m.game.listenAgain}
            <KeyCap pressed={againKey} className="ml-1">
              R
            </KeyCap>
          </Button>
          {study}
          {exit}
        </div>
      </div>
    )
  }

  const rhythm = result.mode === "rhythm"
  const tip = !rhythm
    ? result.errors <= 2
      ? { text: m.game.tipRhythm, label: m.game.playRhythm, run: () => onMode("rhythm") }
      : null
    : result.accuracy >= 0.9 && speed < 1.5
      ? {
          text:
            locale === "en"
              ? `Nice. Try ${tempo(clampSpeed(speed + SPEED_STEP))}?`
              : `Mandou bem. Que tal a ${tempo(clampSpeed(speed + SPEED_STEP))}?`,
          label:
            locale === "en"
              ? `Speed up to ${tempo(clampSpeed(speed + SPEED_STEP))}`
              : `Acelerar para ${tempo(clampSpeed(speed + SPEED_STEP))}`,
          run: () => onSpeed(clampSpeed(speed + SPEED_STEP)),
        }
      : result.accuracy < 0.6 && speed > 0.25
        ? {
            text:
              locale === "en"
                ? "Slow is smooth: the notes are easier to catch."
                : "Devagar se aprende rápido: as notas ficam mais fáceis de pegar.",
            label:
              locale === "en"
                ? `Try ${tempo(clampSpeed(speed - 0.15))}`
                : `Tentar a ${tempo(clampSpeed(speed - 0.15))}`,
            run: () => onSpeed(clampSpeed(speed - 0.15)),
          }
        : null

  const stats = rhythm
    ? [
        { label: m.game.perfect, value: result.perfect, cls: "text-amber-300" },
        { label: m.game.good, value: result.good, cls: "text-sky-300" },
        { label: m.game.miss, value: result.miss + result.wrong, cls: "text-rose-300" },
        { label: m.game.maxCombo, value: result.maxCombo },
      ]
    : [
        { label: m.game.notes, value: result.total },
        { label: m.game.errors, value: result.errors, cls: result.errors ? "text-rose-300" : "text-emerald-300" },
        { label: m.game.bestStreak, value: result.maxCombo },
      ]

  return (
    // the grade slams in, then the score and the counts roll up, then the way forward
    <div className="flex w-full max-w-xl flex-col items-center gap-5">
      <div className="flex w-full items-center justify-center gap-6 sm:gap-8">
        <span className="relative">
          <span aria-hidden className={cn("absolute inset-0 m-auto size-32 animate-grade-flash rounded-full blur-2xl", GRADE_FLASH[result.grade])} />
          <GradeLetter grade={result.grade} className="relative inline-block animate-grade-slam pr-2 text-[7rem] leading-none sm:text-[9rem]" />
        </span>
        <div className={cn(ENTER, "flex min-w-0 flex-col gap-1 slide-in-from-right-4")} style={delay(380)}>
          <p className="truncate text-sm text-zinc-400">
            {title} · {tempo(speed)}
          </p>
          {rhythm ? (
            <Counter value={result.score} from={0} duration={1100} delay={420} className="text-5xl font-bold tracking-tight tabular-nums" />
          ) : (
            <p className="text-2xl font-bold text-balance">{result.errors === 0 ? m.game.noMisses : m.game.finishedSong}</p>
          )}
          <p className="text-sm text-zinc-400 tabular-nums">
            <Counter value={result.accuracy} format="pct1" from={0} duration={1100} delay={420} /> {m.game.accuracyOf}
            {record.isNew ? (
              <span className={cn(ENTER, "ml-2 inline-block zoom-in-150")} style={delay(1300)}>
                <span className="animate-shimmer bg-linear-to-r from-amber-300 via-white to-amber-300 bg-[length:200%_100%] bg-clip-text font-semibold text-transparent">
                  {m.game.newRecord}
                </span>
              </span>
            ) : rhythm && record.best != null && record.best > result.score ? (
              <span className="ml-2">
                · {m.game.record} {record.best.toLocaleString(locale === "en" ? "en-US" : "pt-BR")}
              </span>
            ) : null}
          </p>
        </div>
      </div>
      <dl className={cn("grid w-full gap-2 text-center", stats.length === 4 ? "grid-cols-4" : "grid-cols-3")}>
        {stats.map((s, i) => (
          <div key={s.label} className={cn(ENTER, "flex flex-col-reverse rounded-xl bg-white/5 py-2 slide-in-from-bottom-3")} style={delay(520 + i * 70)}>
            <dt className="text-xs text-zinc-400">{s.label}</dt>
            <dd className={cn("text-xl font-bold tabular-nums", s.cls)}>
              <Counter value={s.value} from={0} duration={700} delay={560 + i * 70} />
            </dd>
          </div>
        ))}
      </dl>
      {tip && (
        <p className={cn(ENTER, "text-base text-balance text-zinc-200")} style={delay(820)}>
          {tip.text}
        </p>
      )}
      <div className={cn(ENTER, "flex flex-wrap justify-center gap-2 slide-in-from-bottom-2")} style={delay(880)}>
        <Button size="xl" autoFocus onClick={onAgain} aria-keyshortcuts="R" className="bg-amber-400 font-bold text-amber-950 hover:bg-amber-300">
          <RotateCcwIcon data-icon="inline-start" /> {m.game.playAgain}
          <KeyCap pressed={againKey} tone="neutral" className="ml-1">
            R
          </KeyCap>
        </Button>
        {tip && (
          <Button size="xl" variant="outline" onClick={tip.run}>
            {tip.label}
          </Button>
        )}
        {study}
        {exit}
      </div>
    </div>
  )
}
