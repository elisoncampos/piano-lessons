import { CheckIcon, GraduationCapIcon, SearchIcon, XIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { studyLink } from "./coaching"
import { Link, useNavigate } from "react-router"

import { HAND_LABEL } from "@/components/game/modes"
import { Button } from "@/components/ui/button"
import { handOptions } from "@/hooks/use-song-practice"
import { CHORD_TYPES, CHORD_BY_ID, inversionCount, INVERSION_NAMES } from "@/lib/music/chords"
import type { Hands, Piece } from "@/lib/music/melody"
import { rootPickerLabel, ROOT_PCS } from "@/lib/music/notes"
import { SCALE_TYPES } from "@/lib/music/scales"
import type { Goal } from "@/lib/teacher/course"
import { cn } from "@/lib/utils"
import { useSettings } from "@/store/settings"
import { useTeacher } from "@/store/teacher"

export interface Choice {
  piece: Piece
  source: string
}

export function TeacherLink({ goal, compact = false }: { goal: Goal; compact?: boolean }) {
  return (
    <Link
      to={studyLink(goal)}
      onClick={() => useTeacher.getState().choose(goal)}
      className="inline-flex shrink-0 items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium transition-colors hover:bg-amber-500/15"
      aria-label="Praticar por etapas"
      title="Praticar por etapas"
    >
      <GraduationCapIcon className="size-5 text-amber-500" />
      <span className={compact ? "max-lg:sr-only" : ""}>Praticar por etapas</span>
    </Link>
  )
}

const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
const field = "w-full rounded-lg border bg-background px-3 py-2.5 text-sm"

export function GoalPicker({ goal, choices, close }: { goal: Goal; choices: Choice[]; close: () => void }) {
  const navigate = useNavigate()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  const [kind, setKind] = useState(goal.kind)
  const [song, setSong] = useState(goal.kind === "song" ? goal.id : choices[0].piece.id)
  const [query, setQuery] = useState("")
  const [hands, setHands] = useState<Hands>(goal.hands)
  const [root, setRoot] = useState(goal.kind === "song" ? 0 : goal.root)
  const [chord, setChord] = useState(goal.kind === "chord" ? goal.type : "maj")
  const [scale, setScale] = useState(goal.kind === "scale" ? goal.type : "major")
  const [inv, setInv] = useState(goal.kind === "chord" ? goal.inversion : 0)
  const notation = useSettings((s) => s.notation)
  const filtered = choices.filter((c) =>
    normalize(c.piece.title + " " + c.source).includes(normalize(query.trim()))
  )
  const active = filtered.find((c) => c.piece.id === song) ?? filtered[0]
  const options: Hands[] = kind === "song" && active ? handOptions(active.piece.notes) : ["right", "left"]
  const selected = options.includes(hands) ? hands : options[0]
  const choose = () => {
    const hand = selected === "left" ? "left" : "right"
    const next: Goal =
      kind === "song"
        ? { kind, hands: selected, id: active.piece.id }
        : kind === "scale"
          ? { kind, hands: hand, root, type: scale }
          : { kind, hands: hand, root, type: chord, inversion: inv }
    useTeacher.getState().choose(next)
    navigate(studyLink(next), { replace: true })
    close()
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby="goal-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
      className="m-auto max-h-[92svh] w-[min(94vw,32rem)] rounded-2xl border bg-background text-foreground shadow-2xl backdrop:bg-black/55 backdrop:backdrop-blur-sm"
    >
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 id="goal-title" className="text-2xl font-semibold tracking-tight">
            O que vamos estudar?
          </h2>
          <Button aria-label="Fechar" size="icon" variant="ghost" onClick={close}>
            <XIcon />
          </Button>
        </div>
        <div className="flex rounded-xl bg-muted p-1">
          {(["song", "scale", "chord"] as const).map((k) => (
            <button
              key={k}
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
              className="flex-1 rounded-lg py-2 text-sm font-medium text-muted-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm"
            >
              {{ song: "Música", scale: "Escala", chord: "Acorde" }[k]}
            </button>
          ))}
        </div>
        {kind === "song" ? (
          <>
            <label className="relative">
              <SearchIcon className="absolute top-3 left-3 size-4 text-muted-foreground" />
              <input
                className={cn(field, "pl-9")}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar música ou coleção"
                aria-label="Buscar música"
              />
            </label>
            <div className="max-h-[32svh] overflow-y-auto overscroll-contain">
              {filtered.map(({ piece, source }) => (
                <button
                  key={piece.id}
                  onClick={() => setSong(piece.id)}
                  aria-pressed={active?.piece.id === piece.id}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-muted aria-pressed:bg-amber-500/12"
                >
                  <span>
                    <span className="block font-medium">{piece.title}</span>
                    <span className="text-xs text-muted-foreground">{source}</span>
                  </span>
                  {active?.piece.id === piece.id && (
                    <CheckIcon className="size-5 shrink-0 text-amber-600 dark:text-amber-400" />
                  )}
                </button>
              ))}
              {!filtered.length && (
                <p className="p-3 text-sm text-muted-foreground">Nenhuma música encontrada.</p>
              )}
            </div>
            <Link to="/musicas?m=importar" className="w-fit text-sm underline underline-offset-4">
              Importar arquivo MIDI
            </Link>
          </>
        ) : (
          <>
            <div className="grid grid-cols-[1fr_2fr] gap-3">
              <label className="space-y-1.5 text-sm">
                Tônica
                <select className={field} value={root} onChange={(e) => setRoot(+e.target.value)}>
                  {ROOT_PCS.map((pc) => (
                    <option key={pc} value={pc}>
                      {rootPickerLabel(pc, notation)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="min-w-0 space-y-1.5 text-sm">
                Tipo
                <select
                  className={field}
                  value={kind === "scale" ? scale : chord}
                  onChange={(e) => {
                    if (kind === "scale") setScale(e.target.value)
                    else {
                      setChord(e.target.value)
                      setInv(0)
                    }
                  }}
                >
                  {(kind === "scale" ? SCALE_TYPES : CHORD_TYPES).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {kind === "chord" && (
              <label className="space-y-1.5 text-sm">
                Posição
                <select className={field} value={inv} onChange={(e) => setInv(+e.target.value)}>
                  {INVERSION_NAMES.slice(0, inversionCount(CHORD_BY_ID[chord])).map((name, i) => (
                    <option key={i} value={i}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </>
        )}
        <fieldset className="flex gap-2">
          <legend className="mb-2 text-sm font-medium">Mãos</legend>
          {options.map((h) => (
            <Button
              key={h}
              variant={selected === h ? "default" : "outline"}
              className="flex-1"
              aria-pressed={selected === h}
              onClick={() => setHands(h)}
            >
              {HAND_LABEL[h]}
            </Button>
          ))}
        </fieldset>
        <Button size="xl" disabled={kind === "song" && !active} onClick={choose}>
          Definir objetivo
        </Button>
      </div>
    </dialog>
  )
}
