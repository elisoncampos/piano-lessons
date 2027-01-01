import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, RotateCcwIcon, Volume2Icon } from "lucide-react"
import { Fragment, useCallback, useEffect, useMemo, useState } from "react"

import { Deck } from "@/components/deck/deck"
import { HotkeyButton } from "@/components/game/hotkeys"
import { SlideLead, SlideTitle } from "@/components/deck/slide-text"
import { HandGuide } from "@/components/music/hand-guide"
import { NoteChip } from "@/components/music/note-chip"
import { RootPicker } from "@/components/music/root-picker"
import { Segmented } from "@/components/music/segmented"
import { chordMarks, fingersByNote, spellingLabels } from "@/components/piano/marks"
import { BlockDrill, type Block } from "@/components/practice/block-drill"
import { chordTarget } from "@/components/practice/chord-item"
import { ChordSequence } from "@/components/practice/chord-sequence"
import { MelodyRun } from "@/components/practice/melody-run"
import { ScaleRun } from "@/components/practice/scale-run"
import { Button } from "@/components/ui/button"
import { Coach } from "@/components/teacher/coaching"
import { TeacherLink } from "@/components/teacher/goal-picker"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import {
  BLACK_PCS,
  buildScale,
  chordSymbol,
  chordWords,
  fingerCrossings,
  fingerGroups,
  formatNote,
  FUNCTION_NAMES,
  handStart,
  harmonize,
  joinList,
  mod12,
  neutralSpelling,
  romanSymbol,
  rootSpellings,
  runFingering,
  sameFingering,
  SCALE_FEEL,
  SCALE_GROUPS,
  SCALE_TYPES,
  scaleFingering,
  scaleFingerSteps,
  scaleRun,
  stepsSentence,
  voicing,
  type BuiltScale,
  type Hand,
  type HarmonicFunction,
  type Notation,
  type ScaleType,
} from "@/lib/music"
import { useNotePreview, usePiecePlayer } from "@/hooks/use-piece-player"
import { chordTutor, scaleTutor, suggestedFingers } from "@/lib/music/tutor"
import { useInput } from "@/store/input"
import type { Piece } from "@/lib/music/melody"
import { FOCUS_RANGE, useFocusKeyboard, useKeyboardDisplay, type Marks } from "@/store/keyboard-view"
import { useProgress } from "@/store/progress"
import { useSettings } from "@/store/settings"
import { useUiPrefs } from "@/store/ui-prefs"

// ------------------------------------------------------------------ the study path

const CHAPTER_IDS = ["know", "right", "left", "fluency", "chords"] as const
type ChapterId = (typeof CHAPTER_IDS)[number]
const CHAPTER_LABELS: Record<ChapterId, string> = {
  know: "Conhecer",
  right: "Mão direita",
  left: "Mão esquerda",
  fluency: "Fluência",
  chords: "Acordes",
}
const CHAPTERS = CHAPTER_IDS

interface StudyStep {
  id: string
  chapter: ChapterId | null
  /** short name, for "Próximo: …" */
  label: string
}

/** Slides you only read: they count as done once seen. */
const READ_ONLY = new Set(["som", "desenho", "dedos-d", "dedos-e", "acordes", "fim"])

/**
 * How to study a scale: hear it, see its shape, then each hand on its own
 * (fingers → hand positions as blocks → the thumb crossing → the whole scale),
 * then fluency (hands together, evenness, two octaves) and its chords.
 */
function studySteps(withFingering: boolean, withChords: boolean): StudyStep[] {
  const steps: StudyStep[] = [
    { id: "som", chapter: "know", label: "O som" },
    { id: "desenho", chapter: "know", label: "O desenho" },
  ]
  for (const [h, chapter] of [
    ["d", "right"],
    ["e", "left"],
  ] as const) {
    steps.push({ id: `dedos-${h}`, chapter, label: "Os dedos" })
    if (withFingering)
      steps.push(
        { id: `blocos-${h}`, chapter, label: "As posições" },
        { id: `passagem-${h}`, chapter, label: h === "d" ? "A passagem do polegar" : "O cruzamento" }
      )
    steps.push({ id: `escala-${h}`, chapter, label: "A escala inteira" })
  }
  steps.push(
    { id: "juntas", chapter: "fluency", label: "As duas mãos" },
    { id: "regular", chapter: "fluency", label: "Regularidade" },
    { id: "oitavas", chapter: "fluency", label: "Duas oitavas" }
  )
  if (withChords)
    steps.push(
      { id: "acordes", chapter: "chords", label: "Os acordes" },
      { id: "acordes-treino", chapter: "chords", label: "Acordes em sequência" }
    )
  steps.push({ id: "fim", chapter: null, label: "Fim" })
  return steps
}

/** Keys in the order people usually learn them: around the circle of fifths. */
const MAJOR_ORDER = [0, 7, 2, 9, 4, 11, 5, 10, 3, 8, 1, 6]
const MINOR_ORDER = [9, 4, 11, 6, 1, 8, 2, 7, 0, 5, 10, 3]
const isMinorKind = (type: ScaleType) => type.tones.some(([s, d]) => d === 3 && s === 3)
const orderFor = (type: ScaleType) => (isMinorKind(type) ? MINOR_ORDER : MAJOR_ORDER)

const HAND_WORD: Record<Hand, string> = { right: "direita", left: "esquerda" }
const handOf = (stepId: string): Hand => (stepId.endsWith("-e") ? "left" : "right")

/** Keyboard zoom for a step: three octaves around middle C, wider when the step needs it. */
function stepRange(stepId: string, rootPc: number, hand: Hand): [number, number] {
  const r = handStart(rootPc, "right")
  const l = handStart(rootPc, "left")
  let [lo, hi] = [r, r + 12]
  if (stepId.endsWith("-e")) [lo, hi] = [l, l + 12]
  else if (stepId === "juntas") [lo, hi] = [l, r + 12]
  else if (stepId === "regular") [lo, hi] = hand === "left" ? [l, l + 12] : [r, r + 12]
  else if (stepId === "oitavas") [lo, hi] = hand === "left" ? [l, l + 24] : [r, r + 24]
  return [Math.min(FOCUS_RANGE[0], lo - mod12(lo)), Math.max(FOCUS_RANGE[1], hi + ((12 - mod12(hi)) % 12))]
}

/** "2 teclas pretas: F♯ e C♯." (lower: to continue a sentence) */
function blackKeysText(scale: BuiltScale, notation: Notation, lower = false) {
  const black = scale.notes.filter((n) => BLACK_PCS.has(n.pc)).map((n) => formatNote(n.spelled, notation))
  const text = !black.length
    ? "Só teclas brancas."
    : `${black.length === 1 ? "Uma tecla preta" : `${black.length} teclas pretas`}: ${joinList(black)}.`
  return lower ? text[0].toLowerCase() + text.slice(1) : text
}

// ------------------------------------------------------------------ shared

const scaleSelectItems = SCALE_TYPES.map((s) => ({ value: s.id, label: s.name }))

export function ScaleTypeSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Select items={scaleSelectItems} value={value} onValueChange={(v) => v && onChange(String(v))}>
      <SelectTrigger className="h-12 min-w-64 text-base">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {SCALE_GROUPS.map((g) => (
          <SelectGroup key={g}>
            <SelectLabel>{g}</SelectLabel>
            {SCALE_TYPES.filter((s) => s.group === g).map((s) => (
              <SelectItem key={s.id} value={s.id} className="text-base">
                {s.name}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Everything a slide needs to know about the scale being studied. */
interface Study {
  scale: BuiltScale
  name: string
  notation: Notation
  /** semitone offsets, one octave up */
  up: number[]
  /** ascending fingering per hand (null: no standard one) */
  fingers: Record<Hand, number[] | null>
  nameOf: (midi: number) => string
}

/** One octave of the scale on the keyboard, where that hand plays it, with fingers. */
function useScaleOnKeyboard(study: Study, hand: Hand, withFingers: boolean, demoIndex?: number) {
  const { scale, up, nameOf, notation } = study
  const held = useInput((s) => s.held)
  const fingers = useMemo(() => suggestedFingers(scale, hand), [scale, hand])
  const view = useMemo(() => {
    const marks: Marks = {}
    const start = handStart(scale.rootPc, hand)
    const index = demoIndex ?? Math.max(0, up.findIndex((off) => held.includes(start + off)))
    const tutor = scaleTutor(hand, start, up, fingers, index)
    if (demoIndex != null && tutor[0]) tutor[0].state = "down"
    up.forEach((off, i) => {
      const m = start + off
      marks[m] = {
        tone: demoIndex === i ? "next" : mod12(m) === scale.rootPc ? "root" : "target",
        label: nameOf(m),
        finger: withFingers ? fingers[i] : undefined,
      }
    })
    return { marks, tutor, judgePcs: null, heldLabels: spellingLabels(scale.notes, notation) }
  }, [scale, up, fingers, nameOf, notation, hand, withFingers, held, demoIndex])
  useKeyboardDisplay(view)
}

// ------------------------------------------------------------------ slides

function SoundSlide({ study, onRoot, onType }: { study: Study; onRoot: (pc: number) => void; onType: (id: string) => void }) {
  const { scale, name, notation } = study
  const player = usePiecePlayer()
  const last = study.up.length - 1
  const beat = player.beat == null ? null : Math.min(2 * last, Math.floor(player.beat))
  useScaleOnKeyboard(study, "right", false, beat == null ? undefined : last - Math.abs(last - beat))
  const play = () => {
    if (player.playing) return player.stop()
    const start = handStart(scale.rootPc, "right")
    player.play(
      scaleRun(scale.type, "updown").map((o, at) => ({ midi: start + o, at, dur: 1.5, hand: "right" })),
      { bpm: 240, wholeBeats: true }
    )
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <RootPicker value={scale.rootPc} onChange={onRoot} className="justify-center" />
        <ScaleTypeSelect value={scale.type.id} onChange={onType} />
      </div>
      <SlideTitle className="text-[clamp(2.5rem,min(13cqh,9cqw),4.5rem)] leading-none">{name}</SlideTitle>
      <Coach
        goal={{ kind: "scale", root: scale.rootPc, type: scale.type.id, hands: "right" }}
        tip={SCALE_FEEL[scale.type.id] + " Ouça e acompanhe as teclas acesas."}
        action={false}
      />
      <div className="flex flex-wrap justify-center gap-2">
        {[...scale.notes, scale.notes[0]].map((n, i) => (
          <NoteChip
            key={i}
            size="lg"
            name={formatNote(n.spelled, notation)}
            tone={n.pc === scale.rootPc ? "root" : "default"}
            className="min-w-14"
          />
        ))}
      </div>
      <HotkeyButton hotkey="listen" variant="outline" size="xl" onPress={play}>
        <Volume2Icon data-icon="inline-start" /> {player.playing ? "Parar" : "Ouvir"}
      </HotkeyButton>
    </>
  )
}

function ShapeSlide({ study }: { study: Study }) {
  const { scale, name, notation } = study
  useScaleOnKeyboard(study, "right", false)
  return (
    <>
      <SlideTitle>O desenho de {name}</SlideTitle>
      <div className="flex flex-wrap items-center justify-center gap-1">
        {scale.notes.map((n, i) => (
          <Fragment key={i}>
            <NoteChip size="lg" name={formatNote(n.spelled, notation)} sub={n.label} tone={i === 0 ? "root" : "default"} />
            <span
              className={cn(
                "w-7 text-center text-base font-semibold",
                scale.steps[i] === 1 ? "text-amber-500" : "text-muted-foreground"
              )}
            >
              {scale.stepSymbols[i]}
            </span>
          </Fragment>
        ))}
        <NoteChip size="lg" name={formatNote(scale.root, notation)} sub="8" tone="muted" />
      </div>
      <SlideLead>
        T é um tom (pula uma tecla), S é um semitom (a tecla vizinha). {stepsSentence(scale)}
      </SlideLead>
      <p className="text-lg">{blackKeysText(scale, notation)}</p>
    </>
  )
}

function FingersSlide({ study, hand }: { study: Study; hand: Hand }) {
  const { scale, up, notation, nameOf } = study
  const fingers = study.fingers[hand]
  useScaleOnKeyboard(study, hand, true)
  const crossings = new Set(fingers ? fingerCrossings(fingers, hand) : [])
  const twins = useMemo(() => {
    const pcs = new Set(sameFingering(scale.rootPc, scale.type.id, hand))
    return orderFor(scale.type)
      .filter((pc) => pcs.has(pc))
      .map((pc) => formatNote(buildScale(pc, scale.type.id).root, notation))
  }, [scale, hand, notation])
  const start = handStart(scale.rootPc, hand)

  return (
    <>
      <SlideTitle>Os dedos da mão {HAND_WORD[hand]}</SlideTitle>
      {fingers ? (
        <>
          <ol className="flex flex-wrap justify-center gap-3" aria-label="Dedos, subindo">
            {up.map((off, i) => (
              <li key={off} className="flex w-12 flex-col items-center gap-2">
                <span
                  className={cn(
                    "flex size-10 items-center justify-center rounded-full text-lg font-semibold",
                    crossings.has(i) ? "bg-amber-400 text-amber-950" : "bg-foreground text-background"
                  )}
                >
                  {fingers[i]}
                </span>
                <span className="text-lg font-medium">{nameOf(start + off)}</span>
              </li>
            ))}
          </ol>
          <ol className="flex max-w-xl flex-col gap-1 text-lg text-balance">
            {scaleFingerSteps(scale, fingers, hand, notation).map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ol>
          {twins.length > 0 && (
            <p className="text-base text-muted-foreground">
              O mesmo dedilhado serve para {joinList(twins)} {scale.type.suffix}.
            </p>
          )}
        </>
      ) : (
        <SlideLead>
          Essa escala não tem um dedilhado padrão. Os números no teclado são uma sugestão calculada pelo tutor.
        </SlideLead>
      )}
    </>
  )
}

function BlocksSlide({ study, hand, onDone }: { study: Study; hand: Hand; onDone: () => void }) {
  const { scale, up, nameOf } = study
  const fingers = study.fingers[hand]!
  const blocks = useMemo<Block[]>(() => {
    const start = handStart(scale.rootPc, hand)
    return fingerGroups(fingers, hand).map((g) => ({ notes: g.map((i) => start + up[i]), fingers: g.map((i) => fingers[i]) }))
  }, [scale, hand, fingers, up])
  return (
    <>
      <SlideTitle>Primeiro, as posições da mão</SlideTitle>
      <SlideLead>
        Toque cada posição de uma vez, como um acorde. Assim a mão aprende onde cada dedo fica antes de tocar nota por nota.
      </SlideLead>
      <BlockDrill hand={hand} blocks={blocks} nameOf={nameOf} onComplete={onDone} />
    </>
  )
}

/** The notes around one thumb crossing, up and back, twice. */
function crossingDrill(fingers: number[], hand: Hand, at: number) {
  const group = fingerGroups(fingers, hand).find((g) => g.includes(at - 1))!
  const from = group.length <= 4 ? group[0] : at - 3
  const there = Array.from({ length: at - from + 1 }, (_, k) => from + k)
  const once = [...there, ...there.slice(0, -1).reverse()]
  return [...once, ...once.slice(1)]
}

function CrossingSlide({ study, hand, onDone }: { study: Study; hand: Hand; onDone: () => void }) {
  const { scale, up, nameOf } = study
  const fingers = study.fingers[hand]!
  const all = fingerCrossings(fingers, hand)
  const [which, setWhich] = useState(0)
  const at = all[Math.min(which, all.length - 1)]
  const drill = useMemo(() => crossingDrill(fingers, hand, at), [fingers, hand, at])
  const start = handStart(scale.rootPc, hand)
  const a = nameOf(start + up[at - 1])
  const b = nameOf(start + up[at])
  return (
    <>
      <SlideTitle>{hand === "right" ? "A passagem do polegar" : "O cruzamento por cima do polegar"}</SlideTitle>
      <SlideLead>
        {hand === "right"
          ? `Do ${a} para o ${b}, o polegar passa por baixo do dedo ${fingers[at - 1]}. Suba e desça duas vezes, sem a mão pular.`
          : `Do ${a} para o ${b}, o dedo ${fingers[at]} passa por cima do polegar. Suba e desça duas vezes, sem a mão pular.`}
      </SlideLead>
      {all.length > 1 && (
        <Segmented
          value={String(which)}
          onChange={(v) => setWhich(Number(v))}
          size="lg"
          aria-label="Qual passagem"
          options={all.map((c, k) => ({
            value: String(k),
            label: `${nameOf(start + up[c - 1])} → ${nameOf(start + up[c])}`,
          }))}
        />
      )}
      <ScaleRun
        scale={scale}
        direction="updown"
        hand={hand}
        run={drill.map((i) => up[i])}
        fingers={drill.map((i) => fingers[i])}
        resetKey={String(at)}
        align="center"
        suggest={start}
        onComplete={onDone}
      />
    </>
  )
}

function WholeSlide({ study, hand, onDone }: { study: Study; hand: Hand; onDone: () => void }) {
  return (
    <>
      <SlideTitle>
        {study.name}, mão {HAND_WORD[hand]}
      </SlideTitle>
      <SlideLead>Suba e desça devagar. Cada nota com a mesma duração, como passos.</SlideLead>
      <ScaleRun
        scale={study.scale}
        direction="updown"
        hand={hand}
        align="center"
        suggest={handStart(study.scale.rootPc, hand)}
        onComplete={onDone}
      />
    </>
  )
}

function HandsTogetherSlide({ study, onDone }: { study: Study; onDone: () => void }) {
  const { scale, name } = study
  const piece = useMemo<Piece>(() => {
    const run = scaleRun(scale.type, "updown")
    const f = {
      right: runFingering(suggestedFingers(scale, "right"), "updown"),
      left: runFingering(suggestedFingers(scale, "left"), "updown"),
    }
    const r = handStart(scale.rootPc, "right")
    const l = handStart(scale.rootPc, "left")
    const last = run.length - 1
    return {
      id: `escala-${scale.rootPc}-${scale.type.id}`,
      title: name,
      bpm: 80,
      meter: 4,
      notes: run.flatMap((o, i) => [
        { at: i, dur: i === last ? 2 : 1, midi: l + o, hand: "left" as const, finger: f.left?.[i] },
        { at: i, dur: i === last ? 2 : 1, midi: r + o, hand: "right" as const, finger: f.right?.[i] },
      ]),
    }
  }, [scale, name])
  return (
    <>
      <SlideTitle>As duas mãos juntas</SlideTitle>
      <SlideLead>A mesma nota nas duas mãos, uma oitava de distância. Os dedos é que são diferentes.</SlideLead>
      <MelodyRun piece={piece} hands="both" onComplete={onDone} />
    </>
  )
}

function HandPicker({ hand, onChange }: { hand: Hand; onChange: (h: Hand) => void }) {
  return (
    <Segmented
      value={hand}
      onChange={onChange}
      size="lg"
      aria-label="Mão"
      options={[
        { value: "right", label: "Mão direita" },
        { value: "left", label: "Mão esquerda" },
      ]}
    />
  )
}

function EvenSlide({ study, hand, onHand, onDone }: { study: Study; hand: Hand; onHand: (h: Hand) => void; onDone: () => void }) {
  return (
    <>
      <SlideTitle>Regular como um relógio</SlideTitle>
      <SlideLead>Suba e desça sem pressa. No fim, o gráfico mostra onde o ritmo tropeçou.</SlideLead>
      <HandPicker hand={hand} onChange={onHand} />
      <ScaleRun
        scale={study.scale}
        direction="updown"
        hand={hand}
        align="center"
        suggest={handStart(study.scale.rootPc, hand)}
        timing
        onComplete={onDone}
      />
    </>
  )
}

function TwoOctavesSlide({
  study,
  hand,
  onHand,
  onDone,
}: {
  study: Study
  hand: Hand
  onHand: (h: Hand) => void
  onDone: () => void
}) {
  return (
    <>
      <SlideTitle>Duas oitavas</SlideTitle>
      <SlideLead>
        {study.fingers[hand]
          ? "Na metade, em vez de terminar, a mão volta para a primeira posição e repete o caminho."
          : "Na metade, continue subindo com o mesmo desenho."}
      </SlideLead>
      <HandPicker hand={hand} onChange={onHand} />
      <ScaleRun
        scale={study.scale}
        direction="updown"
        octaves={2}
        hand={hand}
        align="center"
        suggest={handStart(study.scale.rootPc, hand)}
        onComplete={onDone}
      />
    </>
  )
}

const FUNCTION_TEXT: Record<HarmonicFunction, string> = {
  T: "é um acorde de repouso: soa como voltar para casa",
  SD: "se afasta de casa e prepara a tensão",
  D: "é a tensão máxima, pede para voltar à tônica",
}

function ChordsSlide({ study }: { study: Study }) {
  const { scale, name, notation } = study
  const { playNotes, preview } = useNotePreview()
  const chordStyle = useSettings((s) => s.chordStyle)
  const harmonySize = useUiPrefs((s) => s.harmonySize)
  const setPrefs = useUiPrefs((s) => s.set)
  const harmony = useMemo(() => harmonize(scale.rootPc, scale.type.id, harmonySize), [scale, harmonySize])
  const [selected, setSelected] = useState<number | null>(null)
  const chord = selected != null && harmony ? harmony[selected] : null
  const notes = useMemo(() => (chord ? voicing(chord.chord, 0, 60) : null), [chord])
  const fallback = useMemo(() => {
    const marks: Marks = {}
    const start = handStart(scale.rootPc, "right")
    study.up.forEach((off) => (marks[start + off] = { tone: off % 12 === 0 ? "root" : "scale", label: study.nameOf(start + off) }))
    return { marks, judgePcs: null }
  }, [scale, study])
  const view = useMemo(
    () =>
      chord && notes
        ? {
            tutor: chordTutor(notes),
            preview,
            marks: chordMarks(notes, chord.chord, "note", notation, "target", {}, fingersByNote(notes)),
            judgePcs: null,
            heldLabels: spellingLabels(scale.notes, notation),
          }
        : fallback,
    [chord, notes, notation, scale, fallback, preview]
  )
  useKeyboardDisplay(view)
  if (!harmony) return null

  const pick = (i: number) => {
    setSelected(i)
    playNotes(voicing(harmony[i].chord, 0, 60), { duration: 1.4 })
  }

  return (
    <>
      <SlideTitle>Os acordes de {name}</SlideTitle>
      <SlideLead>Cada nota da escala vira um acorde, só com notas da escala. Toque em um para ouvir.</SlideLead>
      <Segmented
        value={String(harmonySize) as "3" | "4"}
        onChange={(v) => {
          setPrefs({ harmonySize: v === "3" ? 3 : 4 })
          setSelected(null)
        }}
        size="lg"
        options={[
          { value: "3", label: "3 notas" },
          { value: "4", label: "4 notas" },
        ]}
        aria-label="Tamanho dos acordes"
      />
      <div className="grid w-full max-w-2xl grid-cols-4 gap-2 sm:grid-cols-7">
        {harmony.map((dc, i) => (
          <button
            key={i}
            type="button"
            onClick={() => pick(i)}
            aria-pressed={selected === i}
            className={cn(
              "flex flex-col items-center gap-1 rounded-xl px-2 py-3 text-center ring-1 ring-border transition-colors hover:bg-muted/60",
              selected === i && "bg-sky-500/10 ring-2 ring-sky-500"
            )}
          >
            <span className="text-sm text-muted-foreground">{romanSymbol(dc, chordStyle)}</span>
            <span className="text-xl font-semibold">{chordSymbol(dc.chord, chordStyle, notation)}</span>
          </button>
        ))}
      </div>
      <div className="flex min-h-16 max-w-2xl flex-col items-center gap-2">
        {chord && notes ? (
          <>
            <p className="text-lg text-balance">
              <b className="font-semibold">{chordSymbol(chord.chord, chordStyle, notation)}</b> é {chordWords(chord.chord)}.
              {chord.func && ` Ele ${FUNCTION_TEXT[chord.func]} (função de ${FUNCTION_NAMES[chord.func].toLowerCase()}).`}
            </p>
            <HandGuide notes={notes} spelling={spellingLabels(scale.notes, notation)} notation={notation} className="text-left" />
          </>
        ) : (
          <p className="text-lg text-muted-foreground">Comece pelo primeiro: é o acorde de casa.</p>
        )}
      </div>
    </>
  )
}

function ChordDrillSlide({ study, onDone }: { study: Study; onDone: () => void }) {
  const { scale, notation } = study
  const chordStyle = useSettings((s) => s.chordStyle)
  const harmonySize = useUiPrefs((s) => s.harmonySize)
  const harmony = useMemo(() => harmonize(scale.rootPc, scale.type.id, harmonySize), [scale, harmonySize])
  const items = useMemo(
    () =>
      harmony?.map((dc) =>
        chordTarget(dc.chord, chordStyle, notation, {
          caption: `${romanSymbol(dc, chordStyle)} de ${study.name}`,
        })
      ) ?? [],
    [harmony, chordStyle, notation, study.name]
  )
  return (
    <>
      <SlideTitle>Os acordes, um depois do outro</SlideTitle>
      <ChordSequence items={items} onComplete={onDone} className="w-full max-w-2xl" />
    </>
  )
}

function EndSlide({
  study,
  total,
  missing,
  onJump,
  onNext,
  onRestart,
}: {
  study: Study
  total: number
  /** exercises not done yet, with where they are */
  missing: { step: StudyStep; index: number }[]
  onJump: (index: number) => void
  onNext: (pc: number) => void
  onRestart: () => void
}) {
  const { scale, name, notation } = study
  useKeyboardDisplay(null)
  const order = orderFor(scale.type)
  const nextPc = order[(order.indexOf(scale.rootPc) + 1) % order.length]
  const next = buildScale(nextPc, scale.type.id)
  const nextName = `${formatNote(next.root, notation)} ${next.type.suffix}`
  if (missing.length) {
    return (
      <>
        <SlideTitle>Quase lá com {name}</SlideTitle>
        <SlideLead>
          {`Você fez ${total - missing.length} de ${total} exercícios. ${missing.length === 1 ? "Falta este" : "Faltam estes"}:`}
        </SlideLead>
        <ul className="flex max-w-2xl flex-wrap justify-center gap-2">
          {missing.map(({ step, index }) => (
            <li key={step.id}>
              <Button variant="outline" size="lg" onClick={() => onJump(index)} className="text-base">
                {step.chapter && (
                  <span className="text-muted-foreground">{CHAPTER_LABELS[step.chapter]} ·</span>
                )}{" "}
                {step.label}
              </Button>
            </li>
          ))}
        </ul>
        <Button variant="ghost" size="xl" onClick={() => onNext(nextPc)}>
          Pular para {nextName} <ArrowRightIcon data-icon="inline-end" />
        </Button>
      </>
    )
  }

  return (
    <>
      <span className="flex size-16 items-center justify-center rounded-full bg-emerald-500 text-white">
        <CheckIcon className="size-9" />
      </span>
      <SlideTitle>Você estudou {name}!</SlideTitle>
      <SlideLead>Escala se aprende um pouco por dia. Amanhã, repita a regularidade um pouco mais rápido.</SlideLead>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Button size="xl" onClick={() => onNext(nextPc)}>
          Próxima: {nextName} <ArrowRightIcon data-icon="inline-end" />
        </Button>
        <Button variant="ghost" size="xl" onClick={onRestart}>
          <RotateCcwIcon data-icon="inline-start" /> Recomeçar
        </Button>
      </div>
      <p className="text-base text-muted-foreground">
        {nextName}: {blackKeysText(next, notation, true)}
      </p>
    </>
  )
}

// ------------------------------------------------------------------ page

/** Which slide was showing, so coming back to Escalas resumes there. */
let lastSlide = 0

export function ScalesPage() {
  const notation = useSettings((s) => s.notation)
  const prefs = useUiPrefs()
  const scale = useMemo(() => buildScale(prefs.scaleRoot, prefs.scaleId), [prefs.scaleRoot, prefs.scaleId])
  const scaleKey = `${scale.rootPc}:${scale.type.id}`
  const name = `${formatNote(scale.root, notation)} ${scale.type.suffix}`

  const study = useMemo<Study>(() => {
    const spelling = new Map(scale.notes.map((n) => [n.pc, formatNote(n.spelled, notation)]))
    // a note outside the scale: spelled with the scale's own kind of accidental
    const flats = scale.notes.some((n) => n.spelled.acc < 0)
    const outside = (m: number) => {
      const options = rootSpellings(m)
      const pick = options.find((o) => (flats ? o.acc < 0 : o.acc > 0)) ?? neutralSpelling(m)
      return formatNote(options.length === 1 ? options[0] : pick, notation)
    }
    return {
      scale,
      name,
      notation,
      up: scaleRun(scale.type, "up"),
      fingers: {
        right: scaleFingering(scale.rootPc, scale.type.id, "right"),
        left: scaleFingering(scale.rootPc, scale.type.id, "left"),
      },
      nameOf: (m: number) => spelling.get(mod12(m)) ?? outside(m),
    }
  }, [scale, name, notation])

  const steps = useMemo(
    () => studySteps(!!study.fingers.right && !!study.fingers.left, scale.notes.length === 7),
    [study, scale]
  )
  const [index, setIndex] = useState(() => lastSlide)
  const i = Math.min(index, steps.length - 1)
  const step = steps[i]
  useEffect(() => {
    lastSlide = i
  }, [i])
  const go = (to: number) => setIndex(Math.max(0, Math.min(steps.length - 1, to)))

  const [hand, setHand] = useState<Hand>("right")
  const [lo, hi] = stepRange(step.id, scale.rootPc, hand)
  useFocusKeyboard(lo, hi)

  const done = useProgress((s) => s.scaleSteps[scaleKey])
  const mark = useProgress((s) => s.markScaleStep)
  const onDone = useCallback(() => mark(scaleKey, step.id), [mark, scaleKey, step.id])
  useEffect(() => {
    if (READ_ONLY.has(step.id)) onDone()
  }, [step.id, onDone])
  const exercises = steps.filter((s) => !READ_ONLY.has(s.id))
  const missing = steps.flatMap((s, k) => (!READ_ONLY.has(s.id) && !done?.[s.id] ? [{ step: s, index: k }] : []))

  const pickScale = (root: number, id: string) => prefs.set({ scaleRoot: root, scaleId: id })
  const h = handOf(step.id)
  const next = steps[i + 1]

  const chapters = CHAPTERS.map((c) => ({ c, idx: steps.flatMap((s, k) => (s.chapter === c ? [k] : [])) })).filter(
    (x) => x.idx.length
  )

  return (
    <div className="flex h-full flex-col">
      <header className="mx-auto flex w-full max-w-4xl shrink-0 items-start gap-4 px-6 pt-4">
        <button
          type="button"
          onClick={() => go(0)}
          className="-mt-1 shrink-0 rounded-lg px-2 py-1 text-base font-medium transition-colors hover:bg-muted"
          title="Trocar a escala"
        >
          {name}
        </button>
        <nav aria-label="Etapas do estudo" className="flex min-w-0 flex-1 gap-1.5">
          {chapters.map(({ c, idx }) => {
            const first = idx[0]
            const last = idx[idx.length - 1]
            const current = i >= first && i <= last
            const fill = i > last ? 1 : i < first ? 0 : (i - first + 1) / idx.length
            const complete = idx.every((k) => done?.[steps[k].id])
            return (
              <button
                key={c}
                type="button"
                onClick={() => go(first)}
                aria-current={current ? "step" : undefined}
                style={{ flexGrow: idx.length }}
                className="group flex min-w-0 basis-0 flex-col gap-1.5 pt-1 text-left"
              >
                <span className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-amber-500 transition-[width] duration-500"
                    style={{ width: `${fill * 100}%` }}
                  />
                </span>
                <span
                  className={cn(
                    "hidden items-center gap-1 truncate text-xs md:flex",
                    current ? "font-medium text-foreground" : "text-muted-foreground group-hover:text-foreground"
                  )}
                >
                  {CHAPTER_LABELS[c]}
                  {complete && <CheckIcon className="size-3 shrink-0 text-emerald-500" aria-label="feito" />}
                </span>
              </button>
            )
          })}
        </nav>
        <TeacherLink
          goal={{ kind: "scale", root: scale.rootPc, type: scale.type.id, hands: step.chapter === "fluency" ? hand : h }}
          compact
        />
      </header>

      <Deck
        index={i}
        label={`Estudo de ${name}`}
        onPrev={i > 0 ? () => go(i - 1) : undefined}
        onNext={next ? () => go(i + 1) : undefined}
        contentClassName="flex max-w-3xl flex-col items-center gap-6 text-center short:gap-4"
      >
        {step.id === "som" ? (
          <SoundSlide
            key={scaleKey}
            study={study}
            onRoot={(pc) => pickScale(pc, scale.type.id)}
            onType={(id) => pickScale(scale.rootPc, id)}
          />
        ) : step.id === "desenho" ? (
          <ShapeSlide study={study} />
        ) : step.id.startsWith("dedos-") ? (
          <FingersSlide study={study} hand={h} />
        ) : step.id.startsWith("blocos-") ? (
          <BlocksSlide study={study} hand={h} onDone={onDone} />
        ) : step.id.startsWith("passagem-") ? (
          <CrossingSlide study={study} hand={h} onDone={onDone} />
        ) : step.id.startsWith("escala-") ? (
          <WholeSlide study={study} hand={h} onDone={onDone} />
        ) : step.id === "juntas" ? (
          <HandsTogetherSlide study={study} onDone={onDone} />
        ) : step.id === "regular" ? (
          <EvenSlide study={study} hand={hand} onHand={setHand} onDone={onDone} />
        ) : step.id === "oitavas" ? (
          <TwoOctavesSlide study={study} hand={hand} onHand={setHand} onDone={onDone} />
        ) : step.id === "acordes" ? (
          <ChordsSlide study={study} />
        ) : step.id === "acordes-treino" ? (
          <ChordDrillSlide study={study} onDone={onDone} />
        ) : (
          <EndSlide
            study={study}
            total={exercises.length}
            missing={missing}
            onJump={go}
            onNext={(pc) => {
              pickScale(pc, scale.type.id)
              go(0)
            }}
            onRestart={() => go(0)}
          />
        )}
      </Deck>

      <footer className="mx-auto flex w-full max-w-4xl shrink-0 items-center justify-between gap-2 px-2 pt-1 pb-4 sm:gap-3 sm:px-6">
        <Button variant="ghost" size="xl" onClick={() => go(i - 1)} className={cn("max-sm:px-2",i === 0 && "invisible max-sm:hidden")}>
          <ArrowLeftIcon data-icon="inline-start" /> Voltar
        </Button>
        {next && (
          // Enter moves on too, so the hands can stay on the keyboard
          <HotkeyButton hotkey="next" size="xl" onPress={() => go(i + 1)} className="min-w-0 max-sm:mx-auto max-sm:px-2 max-sm:[&_kbd]:hidden">
            <span className="truncate">{i === 0 ? "Começar a estudar" : `Próximo: ${next.label}`}</span>
            <ArrowRightIcon data-icon="inline-end" />
          </HotkeyButton>
        )}
      </footer>
    </div>
  )
}
