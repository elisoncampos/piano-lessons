import {Coach} from "@/components/teacher/coaching"
import { useEffect, useMemo, useRef, useState } from "react"

import { HandGuide } from "@/components/music/hand-guide"
import { NoteChip } from "@/components/music/note-chip"
import { Kbd } from "@/components/ui/kbd"
import { cn } from "@/lib/utils"
import {
  CHORD_FEEL,
  chordSymbol,
  chordWords,
  degreeLabel,
  detect,
  formatNote,
  intervalName,
  joinList,
  midiLabel,
  mod12,
  neutralSpelling,
  noteWords,
  scalesContaining,
  type ChordMatch,
  type ChordStyle,
  type Detection,
  type Notation,
} from "@/lib/music"
import { useHasMidi } from "@/hooks/use-has-midi"
import { onNote, useInput } from "@/store/input"
import { useKeyboardDisplay } from "@/store/keyboard-view"
import { useSettings } from "@/store/settings"

const INTERVAL_TIPS: Record<number, string> = {
  0: "É a mesma nota.",
  1: "O menor passo do teclado: duas teclas vizinhas.",
  2: "Um tom, o passo mais comum das escalas.",
  3: "É a nota que deixa um acorde triste (menor).",
  4: "É a nota que deixa um acorde alegre (maior).",
  5: "Soa aberto, como abertura de hino.",
  6: "O intervalo mais tenso de todos, o coração do acorde dominante.",
  7: "O intervalo mais estável depois da oitava. Tônica + 5ª é o power chord do rock.",
  8: "Soa doce e um pouco melancólico.",
  9: "Soa doce e aberto.",
  10: "É a nota que transforma um acorde maior em dominante (o “7”).",
  11: "Tensa e brilhante, a um semitom da oitava.",
}

interface HistoryItem {
  id: number
  symbol: string
}

export function FreePlayPage() {
  const { notation, chordStyle } = useSettings()
  const held = useInput((s) => s.held)
  const current = useMemo(() => detect(held), [held])
  const [last, setLast] = useState<Detection>({ kind: "empty" })
  const [history, setHistory] = useState<HistoryItem[]>([])
  const peak = useRef<number[]>([])

  useEffect(
    () =>
      onNote(() => {
        const h = useInput.getState().held
        if (h.length) {
          setLast(detect(h))
          if (new Set(h.map(mod12)).size >= new Set(peak.current.map(mod12)).size) peak.current = h
          return
        }
        // all keys up: "Você tocou" is the fullest thing held, not the last key let go
        const d = detect(peak.current)
        peak.current = []
        if (d.kind !== "empty") setLast(d)
        if (d.kind === "chord") {
          const m = d.matches[0]
          const { chordStyle: cs, notation: nt } = useSettings.getState()
          const symbol = chordSymbol(m.chord, cs, nt, m.bass)
          setHistory((hs) => (hs[0]?.symbol === symbol ? hs : [{ id: Date.now(), symbol }, ...hs].slice(0, 12)))
        }
      }),
    []
  )

  const live = held.length > 0
  const shown = live ? current : last
  const primary = shown.kind === "chord" ? shown.matches[0] : null
  // a new chord / note eases in; letting go of the same one doesn't
  const shownKey = shown.kind === "empty" ? "empty" : `${shown.kind}:${[...new Set(shown.notes.map(mod12))].sort((a, b) => a - b).join(",")}`

  const heldLabels = useMemo(() => {
    if (!primary) return undefined
    const out: Record<number, string> = {}
    for (const t of primary.chord.tones) out[t.pc] = formatNote(t.spelled, notation)
    return out
  }, [primary, notation])
  const view = useMemo(() => ({ marks: {}, judgePcs: null, heldLabels }), [heldLabels])
  useKeyboardDisplay(view)

  return (
    <div className="page-enter mx-auto flex min-h-full max-w-3xl flex-col px-6 py-10">
      <Coach goal={primary?{kind:"chord",root:primary.chord.rootPc,type:primary.chord.type.id,hands:"right",inversion:0}:undefined} tip={primary?"Reconheci o acorde. Vamos praticá-lo na posição fundamental?":shown.kind==="note"?"Acrescente outra nota e vamos descobrir o intervalo.":"Experimente tocar três teclas brancas, saltando uma entre elas."}/>
      <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
        {shown.kind !== "empty" && (
          <span key={live ? "live" : "last"} className="animate-in text-lg text-muted-foreground duration-300 fade-in">
            {live ? "Tocando agora" : "Você tocou"}
          </span>
        )}
        <div
          key={shownKey}
          className={cn(
            "flex w-full animate-in flex-col items-center gap-6 transition-opacity duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] fade-in zoom-in-[0.97]",
            !live && shown.kind !== "empty" && "opacity-75"
          )}
        >
          {shown.kind === "empty" && <EmptyState />}
          {shown.kind === "note" && <NoteView d={shown} notation={notation} />}
          {shown.kind === "interval" && <IntervalView d={shown} notation={notation} chordStyle={chordStyle} />}
          {shown.kind === "unknown" && <UnknownView d={shown} notation={notation} chordStyle={chordStyle} />}
          {shown.kind === "chord" && primary && (
            <ChordView m={primary} d={shown} notation={notation} chordStyle={chordStyle} />
          )}
        </div>
      </div>

      {history.length > 0 && (
        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-lg text-muted-foreground">
          <span>Você tocou:</span>
          {history.map((h) => (
            <span key={h.id} className="animate-in font-medium text-foreground/80 duration-500 fade-in slide-in-from-left-3">
              {h.symbol}
            </span>
          ))}
          <button
            type="button"
            onClick={() => setHistory([])}
            className="underline-offset-4 hover:text-foreground hover:underline"
          >
            limpar
          </button>
        </div>
      )}
    </div>
  )
}

function EmptyState() {
  const hasMidi = useHasMidi()
  return (
    <div className="flex max-w-md flex-col items-center gap-4">
      <h1 className="text-4xl font-semibold tracking-tight text-balance md:text-5xl">Toque qualquer coisa.</h1>
      <p className="text-xl text-muted-foreground">
        Eu digo o nome do acorde, como ele soa e como posicionar a mão. Se não for um acorde, eu digo o
        que está faltando.
      </p>
      {!hasMidi && (
        <p className="text-lg text-muted-foreground">
          Sem teclado MIDI conectado? Clique nas teclas lá embaixo ou use o teclado do computador:{" "}
          <span className="inline-flex gap-1 align-middle">
            {["A", "S", "D", "F", "G"].map((k) => (
              <Kbd key={k}>{k}</Kbd>
            ))}
          </span>{" "}
          são as teclas brancas e <Kbd>W</Kbd> <Kbd>E</Kbd> <Kbd>T</Kbd> as pretas.
        </p>
      )}
    </div>
  )
}

function BigSymbol({ children }: { children: React.ReactNode }) {
  return <div className="text-7xl leading-none font-semibold tracking-tight md:text-8xl">{children}</div>
}

function ChordView({
  m,
  d,
  notation,
  chordStyle,
}: {
  m: ChordMatch
  d: Extract<Detection, { kind: "chord" }>
  notation: Notation
  chordStyle: ChordStyle
}) {
  const symbol = chordSymbol(m.chord, chordStyle, notation, m.bass)
  const plain = chordSymbol(m.chord, chordStyle, notation)
  const order = [...new Set(d.notes.map(mod12))]
  const feel = CHORD_FEEL[m.chord.type.id]
  const others = d.matches.slice(1, 3)
  // the voicing exactly as played, for hand position
  const spelling: Record<number, string> = {}
  m.chord.tones.forEach((t) => (spelling[t.pc] = formatNote(t.spelled, notation)))

  return (
    <>
      <BigSymbol>{symbol}</BigSymbol>
      <div className="flex max-w-xl flex-col gap-2 text-balance">
        <p className="text-2xl">
          <span className="font-medium">{chordWords(m.chord)}</span>
          {feel && <span className="text-muted-foreground"> — {feel}.</span>}
        </p>
        {!m.isRootPosition && m.bassTone && (
          <p className="text-xl text-muted-foreground">
            Com o {formatNote(m.bass, notation)} no baixo: é a {m.inversion.toLowerCase()} de {plain}. Mesmas
            notas, outra ordem.
          </p>
        )}
        {m.omitted.length > 0 && (
          <p className="text-xl text-muted-foreground">Você deixou a 5ª de fora. Tudo bem, é a nota menos importante do acorde.</p>
        )}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {order.map((pc) => {
          const t = m.chord.tones.find((x) => x.pc === pc)!
          return (
            <NoteChip
              key={pc}
              name={formatNote(t.spelled, notation)}
              sub={degreeLabel(t.semitones, t.degree)}
              size="lg"
              tone={t.degree === 1 ? "root" : "default"}
            />
          )
        })}
      </div>
      <HandGuide notes={d.notes} spelling={spelling} notation={notation} className="max-w-xl text-left" />
      {others.length > 0 && (
        <p className="max-w-xl text-lg text-muted-foreground">
          Também dá para chamar de {joinList(others.map((o) => chordSymbol(o.chord, chordStyle, notation, o.bass)))}.
        </p>
      )}
    </>
  )
}

function NoteView({ d, notation }: { d: Extract<Detection, { kind: "note" }>; notation: Notation }) {
  const s = neutralSpelling(d.pc)
  return (
    <>
      <BigSymbol>{formatNote(s, notation)}</BigSymbol>
      <p className="text-2xl text-muted-foreground">
        {noteWords(s)}
        {d.notes.length > 1 ? `, em ${d.notes.length} oitavas` : `, na oitava ${midiLabel(d.notes[0], notation).replace(/\D+/g, "")}`}.
      </p>
      <p className="max-w-md text-xl text-muted-foreground">Toque mais notas junto para formar um acorde.</p>
    </>
  )
}

function IntervalView({
  d,
  notation,
  chordStyle,
}: {
  d: Extract<Detection, { kind: "interval" }>
  notation: Notation
  chordStyle: ChordStyle
}) {
  const low = d.notes[0]
  const power = d.matches.find((m) => m.chord.type.id === "5")
  return (
    <>
      <BigSymbol>{intervalName(d.semitones)}</BigSymbol>
      <p className="max-w-md text-xl text-balance text-muted-foreground">
        {d.semitones} semitons entre as notas. {INTERVAL_TIPS[d.semitones % 12]}
        {power && ` Aqui ele forma o ${chordSymbol(power.chord, chordStyle, notation)}.`}
      </p>
      <div className="flex gap-2">
        {d.notes.map((m) => (
          <NoteChip key={m} name={midiLabel(m, notation)} sub={m === low ? "baixo" : intervalName(m - low)} />
        ))}
      </div>
    </>
  )
}

function UnknownView({
  d,
  notation,
  chordStyle,
}: {
  d: Extract<Detection, { kind: "unknown" }>
  notation: Notation
  chordStyle: ChordStyle
}) {
  const bass = d.notes[0]
  const keys = scalesContaining(d.pcs, ["major"]).slice(0, 3)
  const name = (pc: number) => formatNote(neutralSpelling(pc), notation)
  return (
    <>
      <BigSymbol>
        <span className="text-muted-foreground">?</span>
      </BigSymbol>
      <p className="text-2xl">Essas notas não formam um acorde comum.</p>
      <div className="flex flex-wrap justify-center gap-2">
        {[...new Set(d.notes.map(mod12))].map((pc) => (
          <NoteChip key={pc} name={name(pc)} sub={pc === mod12(bass) ? "baixo" : intervalName(mod12(pc - bass))} />
        ))}
      </div>
      <div className="flex max-w-md flex-col gap-2 text-xl text-muted-foreground">
        {d.near.slice(0, 2).map((n, i) => {
          const sym = chordSymbol(n.chord, chordStyle, notation)
          const fix = n.missing.length
            ? `acrescente o ${formatNote(n.chord.tones.find((t) => t.pc === n.missing[0])!.spelled, notation)}`
            : `tire o ${name(n.extra[0])}`
          return (
            <p key={i}>
              {i === 0 ? "Quis tocar" : "Ou"} <b className="text-foreground">{sym}</b>? É só {fix}.
            </p>
          )
        })}
        {keys.length > 0 && (
          <p className="text-lg">
            Essas notas cabem na escala de {joinList(keys.map((k) => `${formatNote(k.root, notation)} maior`))}.
          </p>
        )}
      </div>
    </>
  )
}
