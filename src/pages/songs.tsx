import { ArrowLeftIcon, ArrowRightIcon, FileMusicIcon, SquareIcon, Trash2Icon, Volume2Icon } from "lucide-react"
import { useMemo, useState } from "react"
import { Link, useNavigate, useParams } from "react-router"
import { toast } from "sonner"

import { Segmented } from "@/components/music/segmented"
import { MelodyRun } from "@/components/practice/melody-run"
import { MidiFilePicker, PartRoles, type Draft } from "@/components/songs/midi-import"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { SONGS } from "@/content/pieces"
import { LESSON_BY_ID } from "@/content/lessons"
import { usePiecePlayer } from "@/hooks/use-piece-player"
import { cn } from "@/lib/utils"
import { pieceFromMidi } from "@/lib/midi/smf"
import { fitToRange, focusRangeFor, hasHand, type Hands, type Piece } from "@/lib/music/melody"
import { useFocusKeyboard, useKeyboardDisplay } from "@/store/keyboard-view"
import { keyboardRange, useSettings } from "@/store/settings"
import { useSongs } from "@/store/songs"

const LEVEL = { 1: "Fácil", 2: "Médio", 3: "Desafio" } as const

// ------------------------------------------------------------------ list

export function SongsPage() {
  const { songs, best, remove } = useSongs()
  const [draft, setDraft] = useState<Draft | null>(null)
  useKeyboardDisplay(null)

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-14 px-6 py-12">
      <section className="flex flex-col items-start gap-4">
        <h1 className="text-4xl leading-tight font-semibold tracking-tight md:text-5xl">Músicas</h1>
        <p className="max-w-xl text-xl text-muted-foreground">
          Escolha uma música e toque nota por nota. O teclado acende a próxima tecla e espera você acertar.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="px-3 text-xl font-semibold tracking-tight">Para começar</h2>
        <ol className="flex flex-col">
          {SONGS.map(({ piece, level, lesson }) => (
            <li key={piece.id}>
              <Link
                to={`/musicas/${piece.id}`}
                className="flex items-center gap-4 rounded-xl px-3 py-3 transition-colors hover:bg-muted"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-lg font-medium">{piece.title}</span>
                  <span className="text-base text-muted-foreground">{piece.about}</span>
                  <span className="text-sm text-muted-foreground">Ensinada na lição “{LESSON_BY_ID[lesson]?.title}”</span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1 text-base">
                  <span className="text-muted-foreground">{LEVEL[level]}</span>
                  {best[piece.id] != null && (
                    <span className="text-sm text-emerald-600 dark:text-emerald-400">
                      {best[piece.id] === 0 ? "Sem erros" : "Já tocou"}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-col gap-5">
        <div className="flex flex-col gap-2 px-3">
          <h2 className="text-xl font-semibold tracking-tight">Suas músicas</h2>
          <p className="max-w-xl text-lg text-muted-foreground">
            Zelda, Chrono, Final Fantasy, Dragon Quest, Ys: traga o arquivo MIDI da música e ela vira uma aula.
          </p>
        </div>

        {draft ? (
          <ImportPanel draft={draft} onChange={setDraft} onCancel={() => setDraft(null)} />
        ) : (
          <div className="flex flex-col items-start gap-3 px-3">
            <MidiFilePicker onLoad={setDraft} />
            <p className="max-w-xl text-base text-muted-foreground">
              Procure o nome da música seguido de “piano MIDI”, ou exporte do MuseScore em Arquivo, Exportar, MIDI.
              Versões para piano solo funcionam melhor.
            </p>
          </div>
        )}

        {songs.length > 0 && (
          <ol className="flex flex-col">
            {songs.map(({ piece, fileName }) => (
              <li key={piece.id} className="flex items-center gap-2">
                <Link
                  to={`/musicas/${piece.id}`}
                  className="flex min-w-0 flex-1 items-center gap-4 rounded-xl px-3 py-3 transition-colors hover:bg-muted"
                >
                  <FileMusicIcon className="size-5 shrink-0 text-amber-500" aria-hidden />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-lg font-medium">{piece.title}</span>
                    <span className="truncate text-sm text-muted-foreground">{fileName}</span>
                  </span>
                </Link>
                <Button
                  variant="ghost"
                  size="icon-lg"
                  aria-label={`Apagar ${piece.title}`}
                  onClick={() => {
                    remove(piece.id)
                    toast(`“${piece.title}” foi apagada.`)
                  }}
                >
                  <Trash2Icon />
                </Button>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}

// ------------------------------------------------------------------ import

function ImportPanel({ draft, onChange, onCancel }: { draft: Draft; onChange: (d: Draft) => void; onCancel: () => void }) {
  const add = useSongs((s) => s.add)
  const navigate = useNavigate()
  const player = usePiecePlayer()
  const usable = draft.roles.some((r) => r !== "off")
  const build = (id: string) => pieceFromMidi(draft.data, draft.roles, { id, title: draft.title || draft.fileName, simplify: draft.simplify })

  const save = () => {
    player.stop()
    const piece = build(`u-${Date.now().toString(36)}`)
    add({ piece, fileName: draft.fileName, addedAt: Date.now() })
    navigate(`/musicas/${piece.id}`)
  }

  return (
    <div className="flex flex-col gap-6 rounded-2xl bg-muted/50 p-5 md:p-6">
      <label className="flex flex-col gap-2">
        <span className="text-lg font-medium">Nome da música</span>
        <input
          value={draft.title}
          onChange={(e) => onChange({ ...draft, title: e.target.value })}
          className="h-12 rounded-lg border bg-background px-3 text-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>

      <div className="flex flex-col gap-3">
        <p className="text-lg font-medium">Qual mão toca cada parte?</p>
        <p className="text-base text-muted-foreground">
          Já deixei um palpite. “Dividir” manda as notas do Dó central para cima para a direita e as de baixo para a
          esquerda.
        </p>
        <PartRoles draft={draft} onChange={onChange} />
      </div>

      <label className="flex items-start gap-3">
        <Switch checked={draft.simplify} onCheckedChange={(v) => onChange({ ...draft, simplify: v })} className="mt-1" />
        <span className="flex flex-col">
          <span className="text-lg">Simplificar</span>
          <span className="text-base text-muted-foreground">
            Uma nota de cada vez em cada mão: a mais aguda na direita, a mais grave na esquerda.
          </span>
        </span>
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <Button size="xl" disabled={!usable} onClick={save}>
          Salvar e tocar <ArrowRightIcon data-icon="inline-end" />
        </Button>
        <Button
          variant="outline"
          size="xl"
          disabled={!usable}
          onClick={() => {
            if (player.playing) return player.stop()
            const p = build("preview")
            player.play(p.notes, { bpm: p.bpm, to: p.meter * 8 })
          }}
        >
          {player.playing ? <SquareIcon data-icon="inline-start" /> : <Volume2Icon data-icon="inline-start" />}
          {player.playing ? "Parar" : "Ouvir o começo"}
        </Button>
        <Button
          variant="ghost"
          size="xl"
          onClick={() => {
            player.stop()
            onCancel()
          }}
        >
          Cancelar
        </Button>
      </div>
      {!usable && <p className="text-base text-rose-600 dark:text-rose-400">Escolha uma mão para pelo menos uma parte.</p>}
    </div>
  )
}

// ------------------------------------------------------------------ practice

export function SongPage() {
  const { id = "" } = useParams()
  const saved = useSongs((s) => s.songs.find((x) => x.piece.id === id))
  const piece = SONGS.find((x) => x.piece.id === id)?.piece ?? saved?.piece
  if (!piece) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-start gap-4 px-6 py-16">
        <h1 className="text-3xl font-semibold">Não achei essa música.</h1>
        <Button size="xl" nativeButton={false} render={<Link to="/musicas" />}>
          Ver as músicas
        </Button>
      </div>
    )
  }
  return <SongPractice key={piece.id} piece={piece} />
}

const HAND_LABEL: Record<Hands, string> = { right: "Mão direita", left: "Mão esquerda", both: "As duas" }
const HAND_TIP: Record<Hands, string> = {
  right: "Enquanto você toca a direita, o app toca a esquerda junto.",
  left: "Enquanto você toca a esquerda, o app toca a direita junto.",
  both: "Quando as duas mãos acendem juntas, aperte as duas de uma vez.",
}

function SongPractice({ piece }: { piece: Piece }) {
  const keyboardSize = useSettings((s) => s.keyboardSize)
  const record = useSongs((s) => s.record)
  const notes = useMemo(() => fitToRange(piece.notes, keyboardRange(keyboardSize)), [piece, keyboardSize])
  const options = (["right", "left", "both"] as Hands[]).filter((h) =>
    h === "both" ? hasHand(notes, "right") && hasHand(notes, "left") : hasHand(notes, h)
  )
  const [hands, setHands] = useState<Hands>(options[0] ?? "right")
  const [speed, setSpeed] = useState<"slow" | "normal">("normal")
  const [lo, hi] = focusRangeFor(notes)
  useFocusKeyboard(lo, hi)

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-6 py-8">
      <header className="flex flex-col items-start gap-3">
        <Button variant="ghost" size="lg" nativeButton={false} render={<Link to="/musicas" />} className="-ml-3 text-base">
          <ArrowLeftIcon data-icon="inline-start" /> Músicas
        </Button>
        <h1 className="text-4xl leading-tight font-semibold tracking-tight md:text-5xl">{piece.title}</h1>
        {(piece.about || piece.credit) && (
          <p className="max-w-2xl text-xl text-muted-foreground">
            {piece.about}
            {piece.credit && <span className="block pt-1 text-base">{piece.credit}</span>}
          </p>
        )}
      </header>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {options.length > 1 && (
          <Segmented
            value={hands}
            onChange={setHands}
            options={options.map((h) => ({ value: h, label: HAND_LABEL[h] }))}
            size="lg"
            aria-label="Mão"
          />
        )}
        <Segmented
          value={speed}
          onChange={setSpeed}
          options={[
            { value: "slow", label: "Ouvir devagar" },
            { value: "normal", label: "Velocidade normal" },
          ]}
          size="lg"
          aria-label="Velocidade do Ouvir"
        />
      </div>
      {options.length > 1 && <p className={cn("-mt-4 text-lg text-muted-foreground")}>{HAND_TIP[hands]}</p>}

      <MelodyRun
        key={hands}
        piece={piece}
        notes={notes}
        hands={hands}
        speed={speed === "slow" ? 0.6 : 1}
        variant="full"
        onComplete={(errors) => record(piece.id, errors)}
      />
      <p className="text-center text-base text-muted-foreground">Clique numa nota da trilha para começar dali.</p>
    </div>
  )
}
