import { ArrowDownIcon, CheckIcon, ChevronDownIcon, Volume2Icon } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"

import { Disclosure } from "@/components/music/disclosure"
import { HandGuide } from "@/components/music/hand-guide"
import { Coach } from "@/components/teacher/coaching"
import { NoteChip } from "@/components/music/note-chip"
import { Segmented } from "@/components/music/segmented"
import { RootPicker } from "@/components/music/root-picker"
import { chordMarks, fingersByNote, spellingLabels } from "@/components/piano/marks"
import { Piano } from "@/components/piano/piano"
import { Button } from "@/components/ui/button"
import { useChordJudge } from "@/hooks/use-judges"
import { cn } from "@/lib/utils"
import { useNotePreview } from "@/hooks/use-piece-player"
import {
  bassToneForInversion,
  buildChord,
  CHORD_FEEL,
  CHORD_TYPES,
  chordFingering,
  chordRecipe,
  chordSymbol,
  chordWords,
  formatNote,
  INVERSION_NAMES,
  inversionCount,
  joinList,
  neutralSpelling,
  voicing,
  type Hand,
} from "@/lib/music"
import { chordTutor } from "@/lib/music/tutor"
import { mod12 } from "@/lib/music/notes"
import { onNote, useInput } from "@/store/input"
import { recordGuided } from "@/store/teacher"
import { useFocusKeyboard, useKeyboardDisplay } from "@/store/keyboard-view"
import { useSettings } from "@/store/settings"
import { useUiPrefs } from "@/store/ui-prefs"

const COMMON = ["maj", "min", "7", "maj7", "m7", "sus4", "dim", "aug"]

function miniRange(notes: number[]): [number, number] {
  const lo = Math.min(...notes)
  const hi = Math.max(...notes)
  const start = lo - (lo % 12)
  let end = start + 23
  while (end < hi) end += 12
  return [start, end]
}

export function ChordsPage() {
  const { notation, chordStyle } = useSettings()
  const prefs = useUiPrefs()
  const { chordRoot, chordType } = prefs
  const chord = useMemo(() => buildChord(chordRoot, chordType), [chordRoot, chordType])
  const [inversion, setInversion] = useState<number | null>(null)
  const [moreTypes, setMoreTypes] = useState(!COMMON.includes(chordType))
  const invCount = inversionCount(chord.type)
  const inv = inversion != null && inversion < invCount ? inversion : null

  const spelling = useMemo(() => spellingLabels(chord.tones, notation), [chord, notation])
  const notes = useMemo(() => voicing(chord, inv ?? 0, 60), [chord, inv])
  const bassTone = inv != null ? bassToneForInversion(chord, inv) : null

  const [hand, setHand] = useState<Hand>("right")
  const { playNotes, preview } = useNotePreview()
  const singleHand = !!chordFingering(notes, "right")
  const view = useMemo(
    () => ({
      marks: chordMarks(notes, chord, "note", notation, "target", {}, fingersByNote(notes, hand)),
      tutor: chordTutor(notes, hand),
      preview,
      judgePcs: chord.pcs,
      heldLabels: spelling,
    }),
    [notes, chord, notation, spelling, hand, preview]
  )
  useKeyboardDisplay(view)
  useFocusKeyboard()

  // Keep the timing of the keys still held, excluding any released corrections.
  const attacks = useRef(new Map<number, number>())
  const misses = useRef(0)
  useEffect(() => {
    attacks.current.clear()
    misses.current = 0
    return onNote(e => {
      if (e.type === "on") attacks.current.set(e.midi, e.time)
      else attacks.current.delete(e.midi)
    })
  }, [chord, inv, hand])
  const judge = useChordJudge({
    target: chord.pcs,
    bassPc: bassTone?.pc ?? null,
    onMiss: () => { misses.current++ },
    onSuccess: () => {
      const firstMidi = useInput.getState().held[0]
      const bass = mod12(firstMidi)
      const inversion = Array.from({ length: invCount }, (_, n) => n)
        .find(n => bassToneForInversion(chord, n).pc === bass)
      const times = [...attacks.current.values()]
      if (inversion != null && times.length >= chord.pcs.length) {
        recordGuided({ kind: "chord", root: chordRoot, type: chordType, hands: hand, inversion },
          "Acordes · Em bloco", [{ first: Math.min(...times), last: Math.max(...times), misses: misses.current }], { firstMidi })
      }
      misses.current = 0
    },
  })
  const names = (pcs: number[]) => joinList(pcs.map((pc) => spelling[pc] ?? formatNote(neutralSpelling(pc), notation)))
  const symbol = chordSymbol(chord, chordStyle, notation, bassTone?.spelled ?? null)
  const feel = CHORD_FEEL[chord.type.id]
  const pickType = (id: string) => {
    prefs.set({ chordType: id })
    setInversion(null)
  }

  const typeButton = (id: string) => (
    <Button
      key={id}
      variant={id === chordType ? "default" : "ghost"}
      size="lg"
      onClick={() => pickType(id)}
      className="min-w-14 text-base"
    >
      {chordSymbol(buildChord(chordRoot, id), chordStyle, notation)}
    </Button>
  )

  return (
    <div className="page-enter mx-auto flex max-w-3xl flex-col gap-7 px-6 py-6 [@media(max-height:800px)]:gap-4 [@media(max-height:800px)]:py-3">
      <section className="flex flex-col gap-3">
        <RootPicker value={chordRoot} onChange={(pc) => prefs.set({ chordRoot: pc })} />
        <div className="flex flex-wrap items-center gap-1">
          {COMMON.map(typeButton)}
          <Button variant="ghost" size="lg" onClick={() => setMoreTypes((v) => !v)} className="text-base text-muted-foreground">
            {moreTypes ? "Menos" : "Mais tipos"}
            <ChevronDownIcon data-icon="inline-end" className={cn("transition-transform", moreTypes && "rotate-180")} />
          </Button>
        </div>
        {moreTypes && (
          <div className="flex animate-in flex-wrap gap-1 duration-300 fade-in slide-in-from-top-2">
            {CHORD_TYPES.filter((t) => !COMMON.includes(t.id)).map((t) => typeButton(t.id))}
          </div>
        )}
      </section>

      <section className="flex flex-col items-start gap-4 [@media(max-height:800px)]:gap-2.5">
        {/* a new chord slides in */}
        <h1
          key={symbol}
          className="animate-in text-6xl leading-none font-semibold tracking-tight duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] fade-in slide-in-from-bottom-3"
        >
          {symbol}
        </h1>
        <p key={`${symbol}-words`} className="animate-in text-2xl text-balance duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] fade-in slide-in-from-bottom-2">
          {chordWords(chord)}
          {feel && <span className="text-muted-foreground">: {feel}.</span>}
        </p>
        <Coach goal={{kind:"chord",root:chordRoot,type:chordType,hands:hand,inversion:inv??0}} tip="Prepare os dedos sobre as notas indicadas. Toque todas juntas e solte."/>
        <HandGuide notes={notes} spelling={spelling} notation={notation} hand={hand} />
        <div className="flex flex-wrap items-center gap-3">
          {singleHand && (
            <Segmented
              className="overflow-hidden"
              aria-label="Mão para o acorde"
              value={hand}
              onChange={setHand}
              size="lg"
              options={[
                { value: "right", label: "Mão direita" },
                { value: "left", label: "Mão esquerda" },
              ]}
            />
          )}
          <Button variant="outline" size="xl" onClick={() => playNotes(notes, { duration: 1.6 })}>
            <Volume2Icon data-icon="inline-start" /> Ouvir
          </Button>

        </div>

        <div
          role="status"
          className={cn(
            "flex min-h-16 w-full items-center gap-3 rounded-xl px-5 py-4 text-xl transition-colors duration-300",
            judge.status === "correct" && "animate-pulse-ring",
            judge.status === "correct"
              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              : judge.status === "wrong"
                ? "bg-rose-500/10 text-rose-700 dark:text-rose-300"
                : judge.status === "inversion"
                  ? "bg-amber-500/10 text-amber-700 dark:text-amber-300"
                  : "bg-muted/60"
          )}
        >
          {/* each new verdict eases in */}
          <span key={judge.status} className="flex animate-in items-center gap-3 duration-300 fade-in slide-in-from-left-2">
            {judge.status === "correct" ? (
              <>
                <CheckIcon className="size-6 animate-in duration-500 zoom-in-50" /> Isso, é um {symbol}!
              </>
            ) : judge.status === "wrong" ? (
              <>{names(judge.extra)} não faz parte desse acorde.</>
            ) : judge.status === "partial" ? (
              <>Quase! Falta {names(judge.missing)}.</>
            ) : judge.status === "inversion" ? (
              <>Notas certas! Agora o {formatNote(bassTone!.spelled, notation)} tem que ficar embaixo.</>
            ) : (
              <span className="flex items-center gap-2 text-muted-foreground">
                <ArrowDownIcon className="size-5 text-amber-500" aria-hidden /> Toque as teclas acesas que eu confiro.
              </span>
            )}
          </span>
        </div>
      </section>

      <Disclosure label="Entenda esse acorde">
        <p className="max-w-prose text-xl">{chordRecipe(chord, notation)}</p>
        <div className="flex flex-wrap gap-2">
          {chord.tones.map((t) => (
            <NoteChip
              key={t.degree + "-" + t.semitones}
              size="lg"
              name={formatNote(t.spelled, notation)}
              sub={t.intervalName}
              tone={t.degree === 1 ? "root" : "default"}
              className="min-w-24"
            />
          ))}
        </div>
      </Disclosure>

      {invCount > 1 && (
        <Disclosure label="Outras posições (inversões)">
          <p className="max-w-prose text-xl text-muted-foreground">
            Mesmas notas, outra nota embaixo. Escolha uma para treinar só ela.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {Array.from({ length: invCount }, (_, i) => {
              const v = voicing(chord, i, 60)
              const bass = bassToneForInversion(chord, i)
              const fingers = chordFingering(v, hand)
              const [start, end] = miniRange(v)
              return (
                <button
                  key={i}
                  type="button"
                  aria-pressed={inv === i}
                  onClick={() => {
                    setInversion(inv === i ? null : i)
                    playNotes(inv === i ? voicing(chord, 0, 60) : v, { duration: 1.4 })
                  }}
                  className={cn(
                    "flex flex-col gap-3 rounded-xl p-4 text-left ring-1 ring-border transition-[background-color,box-shadow,translate] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:bg-muted/60 hover:shadow-lg active:translate-y-0",
                    inv === i && "bg-sky-500/10 ring-2 ring-sky-500"
                  )}
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-xl font-semibold">{chordSymbol(chord, chordStyle, notation, bass.spelled)}</span>
                    <span className="text-base text-muted-foreground">{INVERSION_NAMES[i]}</span>
                  </span>
                  <Piano
                    start={start}
                    end={end}
                    marks={chordMarks(v, chord, "none", notation, "target", {}, fingersByNote(v, hand))}
                    interactive={false}
                    labels="none"
                    height={72}
                    minKeyWidth={10}
                    className="pointer-events-none rounded-md bg-zinc-900 p-1"
                  />
                  <span className="text-base text-muted-foreground">
                    {v.map((m) => spelling[m % 12]).join(", ")}
                    {fingers && ` · dedos ${fingers.join("-")}`}
                  </span>
                </button>
              )
            })}
          </div>
        </Disclosure>
      )}
    </div>
  )
}
