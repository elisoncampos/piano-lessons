import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  EyeIcon,
  MusicIcon,
  RotateCcwIcon,
  SquareIcon,
  Volume2Icon,
  XIcon,
} from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useParams } from "react-router"

import { chordMarks, fingersByNote, spellingLabels } from "@/components/piano/marks"
import { MelodyRoll } from "@/components/practice/melody-roll"
import { MelodyRun } from "@/components/practice/melody-run"
import { ScaleRun } from "@/components/practice/scale-run"
import { Deck } from "@/components/deck/deck"
import { HotkeyButton } from "@/components/game/hotkeys"
import { SlideLead as Lead, SlideTitle as Title } from "@/components/deck/slide-text"
import { Disclosure } from "@/components/music/disclosure"
import { MidiFilePicker, PartRoles, rolesSummary, type Draft } from "@/components/songs/midi-import"
import { Button } from "@/components/ui/button"
import { LESSON_BY_ID, LESSONS, PARTS, type Lesson, type Part, type Show, type Step, type Task } from "@/content/lessons"
import { songTitled, useLibrary } from "@/content/library"
import { SLOTS, type SongSlot } from "@/content/pieces"
import { usePiecePlayer } from "@/hooks/use-piece-player"
import { cn } from "@/lib/utils"
import { synth } from "@/lib/audio/synth"
import { guessRoles, pieceFromMidi } from "@/lib/midi/smf"
import { alignToMotif, fitToRange, hasHand, sliceBars, type Hands, type Piece } from "@/lib/music/melody"
import {
  bassToneForInversion,
  buildChord,
  buildScale,
  chordHands,
  formatNote,
  handStart,
  joinList,
  mod12,
  neutralSpelling,
  scaleFingering,
  scaleRun,
  voicing,
  type Notation,
} from "@/lib/music"
import { useInput } from "@/store/input"
import { FOCUS_RANGE, useFocusKeyboard, useKeyboardDisplay, type KeyboardView, type Marks } from "@/store/keyboard-view"
import { useProgress } from "@/store/progress"
import { keyboardRange, useSettings } from "@/store/settings"
import { useLessonSong, useSongs } from "@/store/songs"
import { useHasMidi } from "@/hooks/use-has-midi"

// ------------------------------------------------------------------ visuals

interface Visual {
  view: Partial<KeyboardView>
  notes: number[]
  /** what plays when you press "Ouvir" */
  play: () => void
}

function noteName(m: number, notation: Notation, spelling?: Record<number, string>) {
  return spelling?.[mod12(m)] ?? formatNote(neutralSpelling(m), notation)
}

/** Turns a step's "show" into keyboard marks + a sound. */
function visualFor(show: Exclude<Show, { kind: "melody" | "song" }>, notation: Notation): Visual {
  if (show.kind === "chord") {
    const c = buildChord(show.root, show.chord)
    const notes = voicing(c, show.inversion ?? 0, 60)
    return {
      view: {
        marks: chordMarks(notes, c, "note", notation, "target", {}, fingersByNote(notes)),
        judgePcs: null,
        heldLabels: spellingLabels(c.tones, notation),
      },
      notes,
      play: () => synth.playNotes(notes, { duration: 1.6 }),
    }
  }
  if (show.kind === "scale") {
    const s = buildScale(show.root, show.scale)
    const start = 60 + s.rootPc - (s.rootPc > 6 ? 12 : 0)
    const notes = scaleRun(s.type, "up").map((o) => start + o)
    const fingers = scaleFingering(s.rootPc, s.type.id, "right")
    const marks: Marks = {}
    notes.forEach((m, i) => {
      const n = s.notes.find((x) => x.pc === mod12(m))!
      marks[m] = { tone: n.pc === s.rootPc ? "root" : "target", label: formatNote(n.spelled, notation), finger: fingers?.[i] }
    })
    return {
      view: { marks, judgePcs: null, heldLabels: spellingLabels(s.notes, notation) },
      notes,
      play: () => synth.playNotes(notes, { arpeggio: 0.3, duration: 0.4 }),
    }
  }
  const marks: Marks = {}
  show.notes.forEach((m, i) => (marks[m] = { tone: "target", label: noteName(m, notation), finger: show.fingers?.[i] }))
  return {
    view: { marks, judgePcs: null },
    notes: show.notes,
    play: () =>
      synth.playNotes(show.notes, { arpeggio: show.notes.length > 2 ? 0.3 : 0, duration: show.notes.length > 2 ? 0.5 : 1.2 }),
  }
}

/** "Dedos 1, 3 e 5 da mão direita." */
function fingerHint(notes: number[], notation: Notation, spelling?: Record<number, string>) {
  const plan = chordHands(notes)
  if (plan.right && !plan.left) return `Dedos ${joinList(plan.right.fingers.map(String))} da mão direita.`
  if (plan.left && plan.right) {
    return `${joinList(plan.left.notes.map((m) => noteName(m, notation, spelling)))} com a mão esquerda, o resto com a direita.`
  }
  return undefined
}

// ------------------------------------------------------------------ steps

function LookDown() {
  return (
    <p className="flex items-center gap-2 text-lg text-muted-foreground">
      <ArrowDownIcon className="size-5 text-amber-500" aria-hidden /> Veja as teclas acesas lá embaixo
    </p>
  )
}

function SayStep({ step }: { step: Step }) {
  const notation = useSettings((s) => s.notation)
  const show = step.show?.kind === "melody" || step.show?.kind === "song" ? undefined : step.show
  const visual = useMemo(() => (show ? visualFor(show, notation) : null), [show, notation])
  const song = useLessonSong(step.openSong)
  useKeyboardDisplay(visual?.view ?? null)
  return (
    <>
      <Title>{step.title}</Title>
      <Lead>{step.text}</Lead>
      {visual && (
        <div className="flex flex-col items-center gap-4 pt-2">
          <HotkeyButton hotkey="listen" variant="outline" size="xl" onPress={visual.play}>
            <Volume2Icon data-icon="inline-start" /> Ouvir
          </HotkeyButton>
          <LookDown />
        </div>
      )}
      {step.link && (
        <Button size="xl" nativeButton={false} render={<Link to={step.link.to} />}>
          {step.link.label} <ArrowRightIcon data-icon="inline-end" />
        </Button>
      )}
      {song && (
        <Button size="xl" nativeButton={false} render={<Link to={`/musicas?m=${song.piece.id}`} />}>
          Abrir {song.piece.title} <ArrowRightIcon data-icon="inline-end" />
        </Button>
      )}
    </>
  )
}

/** A melody to listen to: the timeline follows the sound and the keys light up as they play. */
function ListenStep({ step, piece, hands = "both" }: { step: Step; piece: Piece; hands?: Hands }) {
  const notation = useSettings((s) => s.notation)
  const player = usePiecePlayer()
  const view = useMemo(() => {
    const marks: Marks = {}
    for (const n of piece.notes) marks[n.midi] ??= { tone: "scale" }
    if (player.beat != null)
      for (const n of piece.notes)
        if (player.beat >= n.at && player.beat < n.at + n.dur)
          marks[n.midi] = { tone: "next", label: noteName(n.midi, notation), finger: n.finger }
    return { marks, judgePcs: null }
  }, [piece, player.beat, notation])
  useKeyboardDisplay(view)
  if (!piece.notes.length) {
    return (
      <>
        <Title>{step.title}</Title>
        <Lead>Esse trecho está vazio no arquivo. Pode seguir.</Lead>
      </>
    )
  }
  return (
    <>
      <Title>{step.title}</Title>
      <Lead>{step.text}</Lead>
      <MelodyRoll
        notes={piece.notes}
        hands={hands}
        meter={piece.meter}
        firstBar={piece.firstBar}
        currentAt={player.beat ?? 0}
        playBeat={player.beat}
        notation={notation}
        height={140}
        maxHeight={210}
      />
      <HotkeyButton
        hotkey="listen"
        variant="outline"
        size="xl"
        onPress={() => (player.playing ? player.stop() : player.play(piece.notes, { bpm: piece.bpm }))}
      >
        {player.playing ? (
          <>
            <SquareIcon data-icon="inline-start" /> Parar
          </>
        ) : (
          <>
            <Volume2Icon data-icon="inline-start" /> Ouvir
          </>
        )}
      </HotkeyButton>
    </>
  )
}

function MelodyStep({
  step,
  piece,
  hands,
  speed,
  onSolved,
}: {
  step: Step
  piece: Piece
  hands: Hands
  speed?: number
  onSolved: () => void
}) {
  // an imported file may lack a hand (melody only) or be shorter than the stretch asked
  const missing = hands === "both" ? !hasHand(piece.notes, "right") || !hasHand(piece.notes, "left") : !hasHand(piece.notes, hands)
  useEffect(() => {
    if (missing) onSolved()
  }, [missing, onSolved])
  if (missing) {
    const why = !piece.notes.length
      ? "Esse trecho está vazio no arquivo."
      : hands === "both"
        ? "O arquivo que você trouxe não tem as duas mãos nesse trecho."
        : `O arquivo que você trouxe não tem a mão ${hands === "right" ? "direita" : "esquerda"} nesse trecho.`
    return (
      <>
        <Title>{step.title}</Title>
        <Lead>{`${why} Pode seguir.`}</Lead>
      </>
    )
  }
  return (
    <>
      <Title>{step.title}</Title>
      <Lead>{step.text}</Lead>
      <MelodyRun piece={piece} hands={hands} speed={speed} onComplete={onSolved} />
    </>
  )
}

// ------------------------------------------------------------------ game songs (imported)

/** The imported-song reference of a step, if it has one. */
function songRef(step: Step | undefined): { slot: string; bars?: [number, number] } | null {
  if (step?.play?.kind === "song") return step.play
  if (step?.show?.kind === "song") return step.show
  return null
}

/** The imported song a step uses, fitted to the keyboard and cut to the step's bars. */
function useStepSong(step: Step | undefined): Piece | null {
  const ref = songRef(step)
  const song = useLessonSong(ref?.slot)
  const size = useSettings((s) => s.keyboardSize)
  const from = ref?.bars?.[0]
  const to = ref?.bars?.[1]
  return useMemo(() => {
    if (!song) return null
    const fitted = { ...song.piece, notes: fitToRange(song.piece.notes, keyboardRange(size)) }
    return from != null && to != null ? sliceBars(fitted, from, to) : fitted
  }, [song, size, from, to])
}

/**
 * Asks for the MIDI file of a game song and lines it up with the lesson:
 * same key and octave as taught, starting where the known opening starts.
 */
function SongImport({ slot, onReady }: { slot: SongSlot; onReady?: () => void }) {
  const song = useLessonSong(slot.id)
  const add = useSongs((s) => s.add)
  const remove = useSongs((s) => s.remove)
  const link = useSongs((s) => s.link)
  const keyboardSize = useSettings((s) => s.keyboardSize)
  const [draft, setDraft] = useState<Draft | null>(null)
  const player = usePiecePlayer()
  const library = useLibrary()

  const built = useMemo(() => {
    if (!draft) return null
    const raw = pieceFromMidi(draft.data, draft.roles, { id: "draft", title: slot.title, simplify: true })
    return raw.notes.length ? alignToMotif(raw, slot.motif, keyboardRange(keyboardSize)) : null
  }, [draft, slot, keyboardSize])

  useEffect(() => {
    if (song) onReady?.()
  }, [song, onReady])

  const save = () => {
    if (!built || !draft) return
    player.stop()
    const id = `u-${Date.now().toString(36)}`
    const old = song?.piece.id
    add({
      piece: { ...built.piece, id, title: slot.title, about: `Do jogo ${slot.game}.` },
      fileName: draft.fileName,
      addedAt: Date.now(),
    })
    if (old) remove(old)
    link(slot.id, id)
    setDraft(null)
  }

  if (draft) {
    const fit = !built
      ? { tone: "bad", text: "Escolha uma mão para pelo menos uma parte." }
      : !built.found
        ? {
            tone: "warn",
            text: `Não achei o ${slot.motifName} do começo. Pode ser outra versão, ou a melodia caiu na mão errada: confira abaixo.`,
          }
        : mod12(built.moved) !== 0
          ? { tone: "ok", text: `Achei o ${slot.motifName}. O arquivo está em outro tom, então vou passar para Fá, como você treinou.` }
          : { tone: "ok", text: `Achei o ${slot.motifName}. Está no mesmo tom do treino.` }
    return (
      <div className="flex w-full max-w-xl flex-col items-center gap-5">
        <p className="text-xl">
          {draft.fileName}
          <span className="block pt-1 text-lg text-muted-foreground">{rolesSummary(draft)}</span>
        </p>
        <p
          className={cn(
            "text-lg text-balance",
            fit.tone === "ok" && "text-emerald-700 dark:text-emerald-400",
            fit.tone === "warn" && "text-amber-700 dark:text-amber-400",
            fit.tone === "bad" && "text-rose-600 dark:text-rose-400"
          )}
        >
          {fit.text}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button size="xl" disabled={!built} onClick={save}>
            Usar este arquivo <ArrowRightIcon data-icon="inline-end" />
          </Button>
          <Button
            variant="outline"
            size="xl"
            disabled={!built}
            onClick={() => {
              if (player.playing || !built) return player.stop()
              player.play(built.piece.notes, { bpm: built.piece.bpm, to: built.piece.meter * 4 })
            }}
          >
            {player.playing ? <SquareIcon data-icon="inline-start" /> : <Volume2Icon data-icon="inline-start" />}
            {player.playing ? "Parar" : "Ouvir o começo"}
          </Button>
        </div>
        <Disclosure key={draft.fileName} label="Ajustar as mãos" defaultOpen={!!built && !built.found} className="w-full">
          <PartRoles draft={draft} onChange={setDraft} />
        </Disclosure>
        <MidiFilePicker variant="ghost" onLoad={setDraft}>
          Escolher outro arquivo
        </MidiFilePicker>
      </div>
    )
  }

  if (song) {
    return (
      <div className="flex flex-col items-center gap-3">
        <p role="status" className="flex items-center gap-2 text-2xl font-medium text-emerald-600 dark:text-emerald-400">
          <CheckIcon className="size-7" /> Pronto!
        </p>
        <p className="text-lg text-muted-foreground">A aula vai usar {song.fileName}.</p>
        <MidiFilePicker variant="ghost" onLoad={setDraft}>
          Usar outro arquivo
        </MidiFilePicker>
      </div>
    )
  }

  // the song may already be in the midi/ folder (see content/library.ts)
  const local = songTitled(library, slot.title)
  if (!local) return <MidiFilePicker onLoad={setDraft}>Escolher o arquivo MIDI</MidiFilePicker>
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <Button
        size="xl"
        onClick={() =>
          setDraft({ fileName: local.fileName, title: slot.title, data: local.data, roles: guessRoles(local.data), simplify: true })
        }
      >
        Usar {slot.title} da pasta midi <ArrowRightIcon data-icon="inline-end" />
      </Button>
      <MidiFilePicker variant="outline" onLoad={setDraft}>
        Escolher outro arquivo
      </MidiFilePicker>
    </div>
  )
}

function ImportStep({ step, slot, onSolved }: { step: Step; slot: SongSlot; onSolved: () => void }) {
  return (
    <>
      <Title>{step.title}</Title>
      <Lead>{step.text}</Lead>
      <SongImport slot={slot} onReady={onSolved} />
    </>
  )
}

/** A song step reached without the file (skipped the import): ask for it right here. */
function MissingSongStep({ step, slot }: { step: Step; slot: SongSlot }) {
  return (
    <>
      <Title>{step.title}</Title>
      <Lead>{`Para este passo, preciso do arquivo MIDI de ${slot.title}.`}</Lead>
      <SongImport slot={slot} />
    </>
  )
}

/** Keyboard zoom for a step: C3–C6, wider when the notes need it. */
function stepRange(step: Step | undefined, song: Piece | null): [number, number] {
  const notes: number[] = song ? song.notes.map((n) => n.midi) : []
  if (step?.show?.kind === "keys") notes.push(...step.show.notes)
  if (step?.show?.kind === "melody") notes.push(...step.show.piece.notes.map((n) => n.midi))
  if (step?.play?.kind === "melody") notes.push(...step.play.piece.notes.map((n) => n.midi))
  if (!notes.length) return FOCUS_RANGE
  const lo = Math.min(...notes)
  const hi = Math.max(...notes)
  return [Math.min(FOCUS_RANGE[0], lo - mod12(lo)), Math.max(FOCUS_RANGE[1], hi + ((12 - mod12(hi)) % 12))]
}

interface Target {
  pcs: number[]
  bassPc: number | null
  notes: number[]
  marks: Marks
  spelling: Record<number, string>
}

function targetFor(task: Extract<Task, { kind: "note" | "notes" | "chord" }>, notation: Notation): Target {
  if (task.kind === "chord") {
    const c = buildChord(task.root, task.chord)
    const notes = voicing(c, task.inversion ?? 0, 60)
    return {
      pcs: c.pcs,
      bassPc: task.inversion != null ? bassToneForInversion(c, task.inversion).pc : null,
      notes,
      marks: chordMarks(notes, c, "note", notation, "target", {}, fingersByNote(notes)),
      spelling: spellingLabels(c.tones, notation),
    }
  }
  const pcs = task.kind === "note" ? [task.pc] : task.pcs
  const notes: number[] = []
  for (const pc of pcs) {
    let m = 60 + pc
    while (notes.length && m <= notes[notes.length - 1]) m += 12
    notes.push(m)
  }
  const spelling: Record<number, string> = {}
  pcs.forEach((pc) => (spelling[pc] = formatNote(neutralSpelling(pc), notation)))
  const fingers = notes.length > 1 ? fingersByNote(notes) : {}
  const marks: Marks = {}
  notes.forEach((m) => (marks[m] = { tone: "target", label: spelling[mod12(m)], finger: fingers[m] }))
  return { pcs, bassPc: null, notes, marks, spelling }
}

function useChordCheck(target: Target, onSolved: () => void, onAdvance: () => void) {
  const held = useInput((s) => s.held)
  const [done, setDone] = useState(false)
  const pcsKey = target.pcs.join(",")
  const status = useMemo(() => {
    if (!held.length) return { kind: "idle" as const, missing: [] as number[], extra: [] as number[] }
    const t = new Set(target.pcs)
    const p = new Set(held.map(mod12))
    const missing = [...t].filter((x) => !p.has(x))
    const extra = [...p].filter((x) => !t.has(x))
    const bassOk = target.bassPc == null || mod12(Math.min(...held)) === target.bassPc
    const kind = extra.length ? "wrong" : missing.length ? "partial" : bassOk ? "correct" : "bass"
    return { kind, missing, extra } as const
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [held, pcsKey, target.bassPc])

  const solved = useRef(false)
  useEffect(() => {
    if (status.kind === "correct" && !solved.current) {
      solved.current = true
      setDone(true)
      onSolved()
    }
  }, [status.kind, onSolved])

  const advanced = useRef(false)
  useEffect(() => {
    if (done && held.length === 0 && !advanced.current) {
      advanced.current = true
      const t = window.setTimeout(onAdvance, 350)
      return () => window.clearTimeout(t)
    }
  }, [done, held.length, onAdvance])

  return { status, done }
}

function ChordStep({
  step,
  task,
  onSolved,
  onAdvance,
}: {
  step: Step
  task: Extract<Task, { kind: "note" | "notes" | "chord" }>
  onSolved: () => void
  onAdvance: () => void
}) {
  const notation = useSettings((s) => s.notation)
  const target = useMemo(() => targetFor(task, notation), [task, notation])
  const [revealed, setRevealed] = useState(false)
  const { status, done } = useChordCheck(target, onSolved, onAdvance)
  const showKeys = !step.blind || revealed || done
  const view = useMemo(
    () => ({ marks: showKeys ? target.marks : {}, judgePcs: target.pcs, heldLabels: target.spelling }),
    [showKeys, target]
  )
  useKeyboardDisplay(view)

  const names = (pcs: number[]) => joinList(pcs.map((pc) => target.spelling[pc] ?? formatNote(neutralSpelling(pc), notation)))
  const hint = step.text ?? (task.kind === "chord" && showKeys ? fingerHint(target.notes, notation, target.spelling) : undefined)

  return (
    <>
      <Title>{step.title}</Title>
      <Lead>{hint}</Lead>
      <div role="status" className="flex min-h-16 flex-col items-center justify-center gap-1 text-2xl font-medium">
        {done ? (
          <>
            <span className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <CheckIcon className="size-7" /> Isso!
            </span>
            <span className="text-lg font-normal text-muted-foreground">Solte as teclas para seguir.</span>
          </>
        ) : status.kind === "wrong" ? (
          <span className="text-rose-600 dark:text-rose-400">
            {names(status.extra)} não faz parte. Tente de novo.
          </span>
        ) : status.kind === "partial" ? (
          <span className="text-muted-foreground">Quase! Falta {names(status.missing)}.</span>
        ) : status.kind === "bass" ? (
          <span className="text-amber-600 dark:text-amber-400">
            Notas certas! Agora o {target.spelling[target.bassPc!]} tem que ficar embaixo.
          </span>
        ) : showKeys ? (
          <LookDown />
        ) : (
          <HotkeyButton hotkey="hint" variant="outline" size="xl" onPress={() => setRevealed(true)}>
            <EyeIcon data-icon="inline-start" /> Mostrar a resposta
          </HotkeyButton>
        )}
      </div>
    </>
  )
}

const FIVE_FINGERS = { right: [1, 2, 3, 4, 5, 4, 3, 2, 1], left: [5, 4, 3, 2, 1, 2, 3, 4, 5] }

function RunStep({ step, task, onSolved }: { step: Step; task: Extract<Task, { kind: "scale" | "five" }>; onSolved: () => void }) {
  const scale = useMemo(
    () => buildScale(task.root, task.kind === "five" ? (task.scale ?? "major") : task.scale),
    [task]
  )
  const five = useMemo(() => {
    if (task.kind !== "five") return null
    const up = scale.notes.slice(0, 5).map((n) => n.semitones)
    return { run: [...up, ...up.slice(0, -1).reverse()], fingers: FIVE_FINGERS[task.hand ?? "right"] }
  }, [task, scale])
  return (
    <>
      <Title>{step.title}</Title>
      <Lead>{step.text}</Lead>
      <ScaleRun
        scale={scale}
        direction={task.kind === "five" ? "updown" : (task.direction ?? "up")}
        hand={task.hand ?? "right"}
        run={five?.run}
        fingers={five?.fingers}
        align="center"
        suggest={handStart(scale.rootPc, task.hand ?? "right")}
        onComplete={onSolved}
        className="pt-2"
      />
    </>
  )
}

// ------------------------------------------------------------------ player

function LessonPlayer({ lesson }: { lesson: Lesson }) {
  const [index, setIndex] = useState(0)
  const [solvedAt, setSolvedAt] = useState(-1)
  const markLesson = useProgress((s) => s.markLesson)
  const total = lesson.steps.length
  const finished = index >= total
  const step = lesson.steps[index] as Step | undefined
  const canContinue = (!step?.play && !step?.importSong) || solvedAt === index
  const song = useStepSong(step)
  const [lo, hi] = stepRange(step, song)
  useFocusKeyboard(lo, hi)
  useKeyboardDisplay(null, finished)

  const go = (to: number) => {
    const next = Math.max(0, Math.min(total, to))
    setIndex(next)
    if (next >= total) markLesson(lesson.id)
  }
  const goRef = useRef(go)
  useEffect(() => {
    goRef.current = go
  })
  const onSolved = useMemo(() => () => setSolvedAt(index), [index])
  const onAdvance = useMemo(() => () => goRef.current(index + 1), [index])

  const pct = Math.round((Math.min(index, total) / total) * 100)

  return (
    <div className="flex h-full flex-col">
      <header className="mx-auto flex w-full max-w-3xl shrink-0 items-center gap-4 px-6 pt-4">
        <Button variant="ghost" size="icon-lg" nativeButton={false} render={<Link to="/" />} aria-label="Sair da lição">
          <XIcon className="size-5" />
        </Button>
        <span className="hidden shrink-0 text-base font-medium md:block">{lesson.title}</span>
        <div
          className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progresso da lição"
        >
          <div className="h-full rounded-full bg-amber-500 transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
      </header>

      <Deck
        index={index}
        label={lesson.title}
        onPrev={index > 0 ? () => go(index - 1) : undefined}
        onNext={canContinue && !finished ? () => go(index + 1) : undefined}
        contentClassName="flex max-w-3xl flex-col items-center gap-6 text-center short:gap-4"
      >
        {finished ? (
          <Finished lesson={lesson} onRestart={() => go(0)} />
        ) : step?.importSong ? (
          <ImportStep key={index} step={step} slot={SLOTS[step.importSong]} onSolved={onSolved} />
        ) : step?.play?.kind === "song" || step?.show?.kind === "song" ? (
          !song ? (
            <MissingSongStep key={index} step={step} slot={SLOTS[songRef(step)!.slot]} />
          ) : step.play?.kind === "song" ? (
            <MelodyStep key={index} step={step} piece={song} hands={step.play.hands} speed={0.75} onSolved={onSolved} />
          ) : (
            <ListenStep key={index} step={step} piece={song} />
          )
        ) : step?.play?.kind === "melody" ? (
          <MelodyStep key={index} step={step} piece={step.play.piece} hands={step.play.hands} onSolved={onSolved} />
        ) : step?.show?.kind === "melody" ? (
          <ListenStep key={index} step={step} piece={step.show.piece} hands={step.show.hands} />
        ) : step?.play?.kind === "scale" || step?.play?.kind === "five" ? (
          <RunStep key={index} step={step} task={step.play} onSolved={onSolved} />
        ) : step?.play ? (
          <ChordStep key={index} step={step} task={step.play} onSolved={onSolved} onAdvance={onAdvance} />
        ) : step ? (
          <SayStep key={index} step={step} />
        ) : null}
      </Deck>

      {!finished && (
        <footer className="mx-auto flex w-full max-w-3xl shrink-0 items-center justify-between gap-3 px-6 pt-1 pb-4">
          <Button variant="ghost" size="xl" onClick={() => go(index - 1)} className={cn(index === 0 && "invisible")}>
            <ArrowLeftIcon data-icon="inline-start" /> Voltar
          </Button>
          {canContinue ? (
            // Enter continues too, so the hands can stay on the keyboard
            <HotkeyButton hotkey="next" size="xl" onPress={() => go(index + 1)} className="min-w-44">
              {index === total - 1 ? "Concluir" : "Continuar"} <ArrowRightIcon data-icon="inline-end" />
            </HotkeyButton>
          ) : (
            <Button variant="ghost" size="xl" onClick={() => go(index + 1)} className="text-muted-foreground">
              Pular
            </Button>
          )}
        </footer>
      )}
    </div>
  )
}

function Finished({ lesson, onRestart }: { lesson: Lesson; onRestart: () => void }) {
  const i = LESSONS.findIndex((l) => l.id === lesson.id)
  const next = LESSONS[i + 1]
  return (
    <>
      <span className="flex size-16 items-center justify-center rounded-full bg-emerald-500 text-white">
        <CheckIcon className="size-9" />
      </span>
      <Title>Lição concluída!</Title>
      <Lead>{next ? `Quando quiser, a próxima é “${next.title}”.` : "Você terminou todas as lições. Agora é tocar livre!"}</Lead>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        {next ? (
          <Button size="xl" nativeButton={false} render={<Link to={`/licao/${next.id}`} />}>
            Próxima lição <ArrowRightIcon data-icon="inline-end" />
          </Button>
        ) : (
          <Button size="xl" nativeButton={false} render={<Link to="/livre" />}>
            Tocar livre <ArrowRightIcon data-icon="inline-end" />
          </Button>
        )}
        <Button variant="ghost" size="xl" onClick={onRestart}>
          <RotateCcwIcon data-icon="inline-start" /> Refazer
        </Button>
      </div>
    </>
  )
}

export function LessonPage() {
  const { id = "" } = useParams()
  const lesson = LESSON_BY_ID[id]
  if (!lesson) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-start gap-4 px-6 py-16">
        <h1 className="text-3xl font-semibold">Não achei essa lição.</h1>
        <Button size="xl" nativeButton={false} render={<Link to="/" />}>
          Ver as lições
        </Button>
      </div>
    )
  }
  return <LessonPlayer key={lesson.id} lesson={lesson} />
}

// ------------------------------------------------------------------ home

/** Which home slide was showing, so leaving a lesson brings you back to its part. */
let lastHomeSlide = 0

type Done = Record<string, number | undefined>

function lessonsOf(part: Part) {
  return LESSONS.filter((l) => l.part === part.title)
}

function LessonRow({ lesson, done, isNext }: { lesson: Lesson; done: boolean; isNext: boolean }) {
  return (
    <Link
      to={`/licao/${lesson.id}`}
      className={cn(
        "flex items-center gap-4 rounded-xl px-3 py-2.5 text-lg transition-colors hover:bg-muted",
        isNext && "bg-amber-500/10 hover:bg-amber-500/15"
      )}
    >
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full text-base font-semibold",
          done ? "bg-emerald-500 text-white" : isNext ? "bg-amber-400 text-amber-950" : "bg-muted text-muted-foreground"
        )}
      >
        {done ? <CheckIcon className="size-5" aria-label="Concluída" /> : LESSONS.indexOf(lesson) + 1}
      </span>
      <span className={cn("flex-1", done && "text-muted-foreground")}>{lesson.title}</span>
      {isNext && <ArrowRightIcon className="size-5 text-amber-500" aria-hidden />}
    </Link>
  )
}

function Cover({
  done,
  nextUp,
  onPart,
}: {
  done: Done
  nextUp: Lesson | undefined
  onPart: (part: number) => void
}) {
  const count = LESSONS.filter((l) => done[l.id]).length
  const hasMidi = useHasMidi()
  return (
    <div className="grid items-center gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,19rem)] md:gap-16">
      <section className="flex flex-col items-start gap-5 short:gap-4">
        <h1
          data-stagger
          className="text-[clamp(2.25rem,min(12cqh,8cqw),3.75rem)] leading-[1.05] font-semibold tracking-tight text-balance"
        >
          {count === 0 ? "Aprenda piano do zero." : "Bom te ver de novo."}
        </h1>
        <p data-stagger className="max-w-xl text-xl text-pretty text-muted-foreground">
          {count === 0
            ? "Do primeiro Dó até as músicas dos jogos. Lições curtas, uma ideia por tela."
            : nextUp
              ? `Você já fez ${count} de ${LESSONS.length} lições. Vamos para a próxima?`
              : "Você fez todas as lições. Que tal tocar livre?"}
        </p>
        <div data-stagger className="pt-1">
          {nextUp ? (
            <Button size="xl" nativeButton={false} render={<Link to={`/licao/${nextUp.id}`} />}>
              {count === 0 ? "Começar" : `Continuar: ${nextUp.title}`} <ArrowRightIcon data-icon="inline-end" />
            </Button>
          ) : (
            <Button size="xl" nativeButton={false} render={<Link to="/livre" />}>
              Tocar livre <ArrowRightIcon data-icon="inline-end" />
            </Button>
          )}
        </div>
        {!hasMidi && (
          <p data-stagger className="max-w-md text-base text-pretty text-muted-foreground">
            Sem teclado MIDI conectado. Dá para clicar nas teclas lá embaixo, mas acordes ficam bem mais fáceis com um
            teclado de verdade ligado no computador.
          </p>
        )}
      </section>

      <nav aria-label="Partes do curso" className="hidden flex-col md:flex">
        <p data-stagger className="px-3 pb-2 text-sm text-muted-foreground">
          {PARTS.length} partes
        </p>
        <ol className="flex flex-col">
          {PARTS.map((part, i) => {
            const lessons = lessonsOf(part)
            const n = lessons.filter((l) => done[l.id]).length
            const current = !!nextUp && nextUp.part === part.title
            return (
              <li key={part.title} data-stagger>
                <button
                  type="button"
                  onClick={() => onPart(i + 1)}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-muted"
                >
                  <span
                    className={cn(
                      "w-4 text-sm tabular-nums",
                      current ? "font-semibold text-amber-500" : "text-muted-foreground"
                    )}
                  >
                    {i + 1}
                  </span>
                  <span className={cn("flex-1 truncate", n === lessons.length && "text-muted-foreground")}>
                    {part.title}
                  </span>
                  {n === lessons.length ? (
                    <CheckIcon className="size-4 text-emerald-500" aria-label="Concluída" />
                  ) : n > 0 ? (
                    <span className="text-sm text-muted-foreground tabular-nums">
                      {n}/{lessons.length}
                    </span>
                  ) : null}
                </button>
              </li>
            )
          })}
        </ol>
      </nav>
    </div>
  )
}

function PartSlide({ part, n, done, nextUp }: { part: Part; n: number; done: Done; nextUp: Lesson | undefined }) {
  const lessons = lessonsOf(part)
  const count = lessons.filter((l) => done[l.id]).length
  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:items-center md:gap-16">
      <header className="flex flex-col gap-3">
        <p data-stagger className="text-base font-medium text-amber-500">
          Parte {n}
          {part.optional && <span className="font-normal text-muted-foreground"> · opcional</span>}
        </p>
        <h2
          data-stagger
          className="text-[clamp(2rem,min(10cqh,7cqw),3rem)] leading-tight font-semibold tracking-tight text-balance"
        >
          {part.title}
        </h2>
        {part.goal && (
          <p data-stagger className="flex items-start gap-2 text-lg text-pretty text-muted-foreground">
            <MusicIcon className="mt-1.5 size-4 shrink-0 text-amber-500" aria-hidden /> No fim você toca {part.goal}.
          </p>
        )}
        <p data-stagger className="text-base text-muted-foreground">
          {count === lessons.length
            ? "Parte concluída."
            : count
              ? `${count} de ${lessons.length} lições feitas.`
              : `${lessons.length} lições.`}
        </p>
      </header>
      <ol className="flex flex-col gap-1">
        {lessons.map((l) => (
          <li key={l.id} data-stagger>
            <LessonRow lesson={l} done={!!done[l.id]} isNext={nextUp?.id === l.id} />
          </li>
        ))}
      </ol>
    </div>
  )
}

export function LessonsPage() {
  const lessonsDone = useProgress((s) => s.lessonsDone)
  const nextUp = LESSONS.find((l) => !lessonsDone[l.id])
  useKeyboardDisplay(null)

  const slides = [
    { label: "Início", done: false },
    ...PARTS.map((p, i) => ({
      label: `Parte ${i + 1}: ${p.title}`,
      done: lessonsOf(p).every((l) => lessonsDone[l.id]),
    })),
  ]
  const [index, setIndex] = useState(() => Math.min(lastHomeSlide, slides.length - 1))
  useEffect(() => {
    lastHomeSlide = index
  }, [index])
  const go = (to: number) => setIndex(Math.max(0, Math.min(slides.length - 1, to)))
  const part = PARTS[index - 1]

  return (
    <div className="flex h-full flex-col">
      <Deck
        index={index}
        label="Lições"
        onPrev={index > 0 ? () => go(index - 1) : undefined}
        onNext={index < slides.length - 1 ? () => go(index + 1) : undefined}
        slideClassName="px-6 md:px-10"
        contentClassName="max-w-5xl"
      >
        {part ? (
          <PartSlide part={part} n={index} done={lessonsDone} nextUp={nextUp} />
        ) : (
          <Cover done={lessonsDone} nextUp={nextUp} onPart={go} />
        )}
      </Deck>

      <nav aria-label="Slides" className="flex shrink-0 items-center justify-center gap-2 pb-3">
        <Button variant="ghost" size="icon-lg" aria-label="Anterior" disabled={index === 0} onClick={() => go(index - 1)}>
          <ArrowLeftIcon className="size-5" />
        </Button>
        <div className="flex items-center">
          {slides.map((s, k) => (
            <button
              key={s.label}
              type="button"
              aria-label={s.label}
              aria-current={k === index ? "step" : undefined}
              onClick={() => go(k)}
              className="group flex h-9 items-center px-1"
            >
              <span
                className={cn(
                  "h-2 rounded-full transition-[width,background-color] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]",
                  k === index
                    ? "w-7 bg-amber-500"
                    : cn("w-2 group-hover:bg-muted-foreground/70", s.done ? "bg-emerald-500/80" : "bg-muted-foreground/30")
                )}
              />
            </button>
          ))}
        </div>
        <Button
          variant="ghost"
          size="icon-lg"
          aria-label="Próximo"
          disabled={index === slides.length - 1}
          onClick={() => go(index + 1)}
        >
          <ArrowRightIcon className="size-5" />
        </Button>
      </nav>
    </div>
  )
}
