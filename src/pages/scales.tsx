import { PlayIcon, SquareIcon, Volume2Icon } from "lucide-react"
import { Fragment, useMemo, useState } from "react"

import { Disclosure } from "@/components/music/disclosure"
import { HandGuide } from "@/components/music/hand-guide"
import { NoteChip } from "@/components/music/note-chip"
import { RootPicker } from "@/components/music/root-picker"
import { Segmented } from "@/components/music/segmented"
import { chordMarks, fingersByNote, spellingLabels } from "@/components/piano/marks"
import { chordTarget } from "@/components/practice/chord-item"
import { ChordSequence } from "@/components/practice/chord-sequence"
import { ScaleRun } from "@/components/practice/scale-run"
import { Button } from "@/components/ui/button"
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
import { synth } from "@/lib/audio/synth"
import {
  buildScale,
  chordSymbol,
  chordWords,
  formatNote,
  FUNCTION_NAMES,
  handStart,
  harmonize,
  romanSymbol,
  SCALE_FEEL,
  SCALE_GROUPS,
  SCALE_TYPES,
  scaleFingering,
  scaleFingerSteps,
  scaleRun,
  stepsSentence,
  voicing,
  type Hand,
  type HarmonicFunction,
  type ScaleDirection,
} from "@/lib/music"
import { useFocusKeyboard, useKeyboardDisplay, type Marks } from "@/store/keyboard-view"
import { useSettings } from "@/store/settings"
import { useUiPrefs } from "@/store/ui-prefs"

const FUNCTION_TEXT: Record<HarmonicFunction, string> = {
  T: "é um acorde de repouso: soa como voltar para casa",
  SD: "se afasta de casa e prepara a tensão",
  D: "é a tensão máxima, pede para voltar à tônica",
}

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

type Mode = "explore" | "scale" | "chords"

export function ScalesPage() {
  const { notation, chordStyle } = useSettings()
  const prefs = useUiPrefs()
  const { scaleRoot, scaleId, harmonySize } = prefs
  const scale = useMemo(() => buildScale(scaleRoot, scaleId), [scaleRoot, scaleId])
  const harmony = useMemo(() => harmonize(scaleRoot, scaleId, harmonySize), [scaleRoot, scaleId, harmonySize])
  const [selected, setSelected] = useState<number | null>(null)
  const [mode, setMode] = useState<Mode>("explore")
  const [hand, setHand] = useState<Hand>("right")
  const [direction, setDirection] = useState<ScaleDirection>("up")
  const [octaves, setOctaves] = useState<"1" | "2">("1")
  useFocusKeyboard()

  const up = useMemo(() => scaleRun(scale.type, "up", 1), [scale.type])
  const fingers = useMemo(() => scaleFingering(scale.rootPc, scale.type.id, hand), [scale, hand])
  const selectedChord = selected != null && harmony ? harmony[selected] : null
  const selectedNotes = useMemo(() => (selectedChord ? voicing(selectedChord.chord, 0, 60) : null), [selectedChord])

  const view = useMemo(() => {
    const heldLabels = spellingLabels(scale.notes, notation)
    if (selectedChord && selectedNotes) {
      return {
        marks: chordMarks(selectedNotes, selectedChord.chord, "note", notation, "target", {}, fingersByNote(selectedNotes)),
        judgePcs: null,
        heldLabels,
      }
    }
    // one hand position, with fingers: the keyboard doubles as the fingering chart
    const marks: Marks = {}
    const start = handStart(scale.rootPc, hand)
    up.forEach((off, i) => {
      const m = start + off
      const n = scale.notes[i % scale.notes.length]
      marks[m] = {
        tone: n.pc === scale.rootPc ? "root" : "target",
        label: formatNote(n.spelled, notation),
        finger: fingers?.[i],
      }
    })
    return { marks, judgePcs: null, heldLabels }
  }, [scale, notation, selectedChord, selectedNotes, fingers, hand, up])
  useKeyboardDisplay(view, mode === "explore")

  const reset = () => {
    setSelected(null)
    setMode("explore")
  }

  const pickChord = (i: number) => {
    if (!harmony) return
    if (selected === i) return setSelected(null)
    setSelected(i)
    setMode("explore")
    synth.playNotes(voicing(harmony[i].chord, 0, 60), { duration: 1.4 })
  }

  const playScale = () => {
    const start = handStart(scale.rootPc, "right")
    synth.playNotes(
      scaleRun(scale.type, "updown").map((o) => start + o),
      { arpeggio: 0.25, duration: 0.35 }
    )
  }

  const chordItems = useMemo(
    () =>
      harmony?.map((dc) =>
        chordTarget(dc.chord, chordStyle, notation, {
          caption: `${romanSymbol(dc, chordStyle)} de ${formatNote(scale.root, notation)} ${scale.type.suffix}`,
        })
      ) ?? [],
    [harmony, chordStyle, notation, scale]
  )

  const name = formatNote(scale.root, notation)
  const crossings = new Set(
    (fingers ?? [])
      .map((f, i) => (i > 0 && (hand === "right" ? f === 1 : f > fingers![i - 1]) ? i : -1))
      .filter((i) => i >= 0)
  )

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-14 px-6 py-8">
      <div className="flex flex-wrap items-center gap-3">
        <RootPicker
          value={scaleRoot}
          onChange={(pc) => {
            prefs.set({ scaleRoot: pc })
            reset()
          }}
        />
        <ScaleTypeSelect
          value={scaleId}
          onChange={(id) => {
            prefs.set({ scaleId: id })
            reset()
          }}
        />
      </div>

      <section className="flex flex-col items-start gap-5">
        <h1 className="text-6xl leading-none font-semibold tracking-tight">
          {name} {scale.type.suffix}
        </h1>
        <p className="max-w-prose text-2xl text-balance text-muted-foreground">{SCALE_FEEL[scale.type.id]}</p>
        <div className="flex flex-wrap gap-2">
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
        <Button variant="outline" size="xl" onClick={playScale}>
          <Volume2Icon data-icon="inline-start" /> Ouvir
        </Button>
      </section>

      <section className="flex flex-col items-start gap-6">
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <h2 className="text-3xl font-semibold tracking-tight">Como tocar</h2>
          <Segmented
            value={hand}
            onChange={setHand}
            size="lg"
            options={[
              { value: "right", label: "Mão direita" },
              { value: "left", label: "Mão esquerda" },
            ]}
            aria-label="Mão"
          />
        </div>

        {fingers ? (
          <>
            <ol className="flex flex-wrap gap-3" aria-label="Dedos, subindo">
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
                  <span className="text-lg font-medium">
                    {formatNote(scale.notes[i % scale.notes.length].spelled, notation)}
                  </span>
                </li>
              ))}
            </ol>
            <ol className="flex max-w-prose flex-col gap-2 text-xl">
              {scaleFingerSteps(scale, fingers, hand, notation).map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ol>
          </>
        ) : (
          <p className="max-w-prose text-xl">
            Essa escala não tem um dedilhado padrão. A regra geral: o polegar evita as teclas pretas e passa por baixo
            logo depois de uma preta.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button
            size="xl"
            variant={mode === "scale" ? "secondary" : "default"}
            onClick={() => {
              setSelected(null)
              setMode(mode === "scale" ? "explore" : "scale")
            }}
          >
            {mode === "scale" ? <SquareIcon data-icon="inline-start" /> : <PlayIcon data-icon="inline-start" />}
            {mode === "scale" ? "Parar" : "Treinar a escala"}
          </Button>
          {mode === "scale" && (
            <>
              <Segmented
                value={direction}
                onChange={setDirection}
                size="lg"
                options={[
                  { value: "up", label: "Subindo" },
                  { value: "updown", label: "Sobe e desce" },
                ]}
              />
              <Segmented
                value={octaves}
                onChange={setOctaves}
                size="lg"
                options={[
                  { value: "1", label: "1 oitava" },
                  { value: "2", label: "2 oitavas" },
                ]}
              />
            </>
          )}
        </div>
        {mode === "scale" && (
          <ScaleRun
            scale={scale}
            direction={direction}
            octaves={Number(octaves)}
            hand={hand}
            suggest={handStart(scale.rootPc, hand)}
            className="w-full"
          />
        )}
      </section>

      {harmony && (
        <Disclosure label="Os acordes dessa escala">
          <p className="max-w-prose text-xl text-muted-foreground">
            Cada nota da escala vira um acorde, usando só notas da própria escala. Toque em um para ver e ouvir.
          </p>
          <Segmented
            value={String(harmonySize) as "3" | "4"}
            onChange={(v) => {
              prefs.set({ harmonySize: v === "3" ? 3 : 4 })
              setSelected(null)
            }}
            size="lg"
            options={[
              { value: "3", label: "3 notas" },
              { value: "4", label: "4 notas" },
            ]}
            aria-label="Tamanho dos acordes"
            className="self-start"
          />
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {harmony.map((dc, i) => (
              <button
                key={i}
                type="button"
                onClick={() => pickChord(i)}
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
          {selectedChord && selectedNotes && (
            <div className="flex flex-col gap-3">
              <p className="max-w-prose text-xl">
                <b className="font-semibold">{chordSymbol(selectedChord.chord, chordStyle, notation)}</b> é{" "}
                {chordWords(selectedChord.chord)}.
                {selectedChord.func &&
                  ` Ele ${FUNCTION_TEXT[selectedChord.func]} (função de ${FUNCTION_NAMES[selectedChord.func].toLowerCase()}).`}
              </p>
              <HandGuide notes={selectedNotes} spelling={spellingLabels(scale.notes, notation)} notation={notation} />
            </div>
          )}
          <Button
            size="xl"
            variant={mode === "chords" ? "secondary" : "outline"}
            className="self-start"
            onClick={() => {
              setSelected(null)
              setMode(mode === "chords" ? "explore" : "chords")
            }}
          >
            {mode === "chords" ? <SquareIcon data-icon="inline-start" /> : <PlayIcon data-icon="inline-start" />}
            {mode === "chords" ? "Parar" : "Treinar os acordes em sequência"}
          </Button>
          {mode === "chords" && <ChordSequence key={`${scaleRoot}-${scaleId}-${harmonySize}`} items={chordItems} />}
        </Disclosure>
      )}

      <Disclosure label="Entenda essa escala">
        <div className="flex flex-wrap items-center gap-1">
          {scale.notes.map((n, i) => (
            <Fragment key={i}>
              <NoteChip size="lg" name={formatNote(n.spelled, notation)} sub={n.label} tone={i === 0 ? "root" : "default"} />
              <span className="w-8 text-center text-base font-semibold text-muted-foreground">{scale.stepSymbols[i]}</span>
            </Fragment>
          ))}
          <NoteChip size="lg" name={name} sub="8" tone="muted" />
        </div>
        <p className="max-w-prose text-xl">
          <b className="font-semibold">T</b> é um tom (pula uma tecla) e <b className="font-semibold">S</b> é um semitom
          (a tecla vizinha). {stepsSentence(scale)}
        </p>
        <p className="max-w-prose text-xl text-muted-foreground">{scale.type.description}</p>
      </Disclosure>
    </div>
  )
}
