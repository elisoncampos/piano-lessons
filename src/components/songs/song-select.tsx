import { useAdmin } from "@/store/account"
import { hiddenMusic } from "@/content/visibility"
import {
  ArrowLeftIcon,
  ChevronRightIcon,
  FileMusicIcon,
  FilePlus2Icon,
  MetronomeIcon,
  MinusIcon,
  PlayIcon,
  PlusIcon,
  SquareIcon,
  Trash2Icon,
  TrophyIcon,
  Volume2Icon,
} from "lucide-react"
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import { useNavigate, useSearchParams } from "react-router"
import { Link, useLocale, useMessages } from "@/i18n"
import { toast } from "sonner"

import { GradeLetter, StarChip } from "@/components/game/badges"
import { Counter } from "@/components/game/counter"
import { ENTER, delay, viewTransitionTo } from "@/lib/motion"
import { HAND_LABEL, MODE_ORDER, MODES } from "@/components/game/modes"
import { MidiFilePicker, PartRoles, type Draft } from "@/components/songs/midi-import"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { Switch } from "@/components/ui/switch"
import { lessonById, localizePiece } from "@/content/catalog"
import { useLibrary } from "@/content/library"
import { songsFor } from "@/content/pieces"
import { useMediaQuery } from "@/hooks/use-media-query"
import { usePiecePlayer } from "@/hooks/use-piece-player"
import { useSongPractice } from "@/hooks/use-song-practice"
import { cn } from "@/lib/utils"
import { songStars, starRating } from "@/lib/game/difficulty"
import { pieceFromMidi } from "@/lib/midi/smf"
import { pieceLength, type Piece } from "@/lib/music/melody"
import { useHideDock, useKeyboardDisplay } from "@/store/keyboard-view"
import { scoreKey, songBest, useVisibleSongs, useSongs } from "@/store/songs"
import { NoteArt, songHue } from "./note-art"
import { Coach } from "@/components/teacher/coaching"

const LEVEL = { 1: "Fácil", 2: "Médio", 3: "Desafio" } as const
const IMPORT = "importar"
const SPEED_PRESETS = [0.5, 0.75, 1]

interface SongEntry {
  id: string
  piece: Piece
  /** built-in songs: how hard, and where they're taught */
  level?: 1 | 2 | 3
  lesson?: string
  /** songs from the midi/ folder: the folder they are in */
  collection?: string
  /** imported songs: the file they came from */
  fileName?: string
  /** the rating on its card */
  stars: number
}

const duration = (p: Piece, speed: number) => {
  const s = Math.round((pieceLength(p.notes) * 60) / (p.bpm * speed))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

/** Where the arrows and Enter belong to a control on the page. */
const WIDGETS = "input, textarea, select, [role=slider], [role=group], [role=radiogroup], [role=switch]"

// ------------------------------------------------------------------ screen

/**
 * Song select, rhythm-game style: the list of songs on one side; on the other,
 * the chosen song with how to play it (mode, hands, tempo). "Jogar" opens the
 * song on a screen that's all music.
 */
export function SongSelect() {
  const saved = useVisibleSongs()
  const lastSong = useSongs((s) => s.lastSong)
  const admin = useAdmin()
  const SONGS = songsFor(admin)
  const library = useLibrary()
  const [params, setParams] = useSearchParams()
  const wide = useMediaQuery("(min-width: 768px)")
  const navigate = useNavigate()
  useKeyboardDisplay(null)
  // a game menu: the whole screen for picking; the keyboard comes back with the song
  useHideDock()

  const entries = useMemo<SongEntry[]>(
    () => [
      ...SONGS.map(({ piece, level, lesson }) => ({ id: piece.id, piece, level, lesson, stars: songStars(piece) })),
      ...(library ?? []).map(({ piece, collection, stars }) => ({ id: piece.id, piece, collection, stars })),
      ...saved.map(({ piece, fileName }) => ({ id: piece.id, piece, fileName, stars: songStars(piece) })),
    ],
    [saved, library, SONGS]
  )
  const ids = [...entries.map((e) => e.id), IMPORT]
  const asked = params.get("m")
  const fallback = lastSong && ids.includes(lastSong) ? lastSong : entries[0]?.id
  // a song from the midi/ folder isn't known until the folder loads: wait for it rather than jump to another
  const want = asked ?? lastSong
  const waiting = !library && want != null && !ids.includes(want)
  // on a phone the list comes first; on a wide screen something is always picked
  const current = waiting ? null : asked && ids.includes(asked) ? asked : wide ? fallback : null
  const entry = entries.find((e) => e.id === current)

  const select = (id: string | null) => setParams(id ? { m: id } : {}, { replace: wide })
  const play = (id: string) => {
    useSongs.getState().setLastSong(id)
    navigate(`/musicas/${id}`, { state: { autostart: true }, viewTransition: viewTransitionTo("in") })
  }

  // ↑ ↓ pick a song, Enter plays it
  const nav = useRef({ ids, current, play, select })
  useEffect(() => {
    nav.current = { ids, current, play, select }
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.target instanceof Element && e.target.closest(WIDGETS)) return
      const { ids, current, play, select } = nav.current
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault()
        const i = current ? ids.indexOf(current) : -1
        const next = e.key === "ArrowDown" ? Math.min(ids.length - 1, i + 1) : Math.max(0, i - 1)
        select(ids[next])
      } else if (e.key === "Enter" && current && current !== IMPORT) {
        // on a button, Enter presses that button (a card already picked plays, see below)
        if (e.target instanceof Element && e.target.closest("button, a")) return
        e.preventDefault()
        play(current)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const hue = entry ? songHue(entry.id) : 265
  return (
    <div
      className="dark relative isolate h-full min-h-[28rem] overflow-hidden bg-zinc-950 text-zinc-100"
      // --song-hue is a registered property (index.css), so the glow glides from one song's color to the next
      style={{ "--song-hue": hue, transition: "--song-hue 900ms cubic-bezier(0.16, 1, 0.3, 1)" } as CSSProperties}
    >
      <Backdrop entry={entry} />

      <div className="grid h-full grid-cols-1 md:grid-cols-[minmax(0,1.15fr)_minmax(18rem,0.85fr)]">
        <section
          className={cn("min-h-0 overflow-y-auto", !current && "max-md:hidden")}
          aria-label={entry ? `Configurar ${entry.piece.title}` : "Importar música"}
        >
          {current === IMPORT ? (
            <ImportSetup onBack={() => select(null)} onSaved={(id) => select(id)} />
          ) : entry ? (
            <SongSetup
              key={entry.id}
              entry={entry}
              onPlay={() => play(entry.id)}
              onBack={() => select(null)}
              onDeleted={() => select(null)}
            />
          ) : null}
        </section>

        <section className={cn("min-h-0", current && "max-md:hidden")}>
          <SongList entries={entries} current={current} onPick={select} onPlay={play} />
        </section>
      </div>
    </div>
  )
}

/** The picked song's own notes, huge and faint, under a glow in its color; crossfades between songs. */
function Backdrop({ entry }: { entry?: SongEntry }) {
  const [layers, setLayers] = useState<SongEntry[]>(() => (entry ? [entry] : []))
  if (entry && layers.at(-1)?.id !== entry.id) setLayers([...layers.filter((l) => l.id !== entry.id).slice(-2), entry])
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      {layers.map((e, i) => {
        const leaving = i < layers.length - 1
        return (
          <div
            key={e.id}
            className={cn(
              "absolute inset-0 duration-700",
              leaving ? "animate-out fade-out fill-mode-forwards" : "animate-in fade-in"
            )}
            onAnimationEnd={(ev) => {
              if (leaving && ev.target === ev.currentTarget) setLayers((ls) => ls.filter((l) => l !== e))
            }}
          >
            <NoteArt notes={e.piece.notes} className="absolute inset-0 size-full opacity-[0.07]" />
          </div>
        )
      })}
      <div className="absolute inset-0 bg-[radial-gradient(70%_60%_at_20%_10%,hsl(var(--song-hue)_85%_55%/0.22),transparent_70%)]" />
    </div>
  )
}

// ------------------------------------------------------------------ the list

function SongList({
  entries,
  current,
  onPick,
  onPlay,
}: {
  entries: SongEntry[]
  current: string | null
  onPick: (id: string) => void
  onPlay: (id: string) => void
}) {
  const locale = useLocale()
  const scores = useSongs((s) => s.scores)
  const list = useRef<HTMLDivElement>(null)
  // the same order as `entries`, so ↑ ↓ walk the list as it's drawn
  const sections: { title: string; entries: SongEntry[] }[] = [{ title: "Para começar", entries: entries.filter((e) => e.level) }]
  for (const e of entries) {
    if (!e.collection) continue
    const last = sections.at(-1)!
    if (last.title === e.collection) last.entries.push(e)
    else sections.push({ title: e.collection, entries: [e] })
  }
  const mine = entries.filter((e) => e.fileName)
  // cards come in one after the other, from the right; the ones far below the fold don't wait their turn
  const stagger = (i: number) => delay(60 + Math.min(i, 16) * 35)

  // keep the picked song in view when the arrows move the selection (and the focus with it, if it was in the list)
  useEffect(() => {
    const el = list.current?.querySelector<HTMLElement>("[aria-current=true]")
    if (!el) return
    el.scrollIntoView({ block: "nearest", behavior: "smooth" })
    if (list.current?.contains(document.activeElement)) el.focus({ preventScroll: true })
  }, [current])

  const card = (e: SongEntry, i: number) => {
    const best = songBest(scores, e.id)
    const selected = e.id === current
    return (
      <li key={e.id} className={cn(ENTER, "slide-in-from-right-8")} style={stagger(i)}>
        <button
          type="button"
          aria-current={selected}
          // like a rhythm game: the first click picks the song, a click on the picked one plays it
          onClick={() => (selected ? onPlay(e.id) : onPick(e.id))}
          style={{ "--song-hue": songHue(e.id) } as CSSProperties}
          className={cn(
            "group relative flex w-full items-center gap-3 rounded-xl p-2 pr-3 text-left ring-1 transition-[translate,scale,background-color,box-shadow] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] outline-none focus-visible:ring-2 focus-visible:ring-white/60 active:scale-[0.98]",
            selected
              ? "bg-zinc-800/95 shadow-[0_0_28px_-6px_hsl(var(--song-hue)_85%_60%/0.6)] ring-2 ring-[hsl(var(--song-hue)_85%_62%)] md:-translate-x-3"
              : "bg-zinc-900/75 ring-white/[0.06] hover:bg-zinc-800/80 md:hover:-translate-x-1"
          )}
        >
          {selected && (
            // a glint across the card as it's picked
            <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl">
              <span className="absolute inset-y-0 left-0 w-1/3 animate-shine bg-linear-to-r from-transparent via-white/15 to-transparent" />
            </span>
          )}
          <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-zinc-950 ring-1 ring-white/5">
            <NoteArt
              notes={e.piece.notes}
              beats={e.piece.meter * 4}
              className={cn(
                "size-full p-1.5 transition-[scale,opacity] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]",
                selected ? "scale-115" : "opacity-75 group-hover:opacity-100"
              )}
            />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className={cn("truncate font-semibold transition-colors duration-300", selected ? "text-white" : "text-zinc-200")}>
              {localizePiece(e.piece, locale).title}
            </span>
            <span className="truncate text-xs text-zinc-400">
              {e.fileName ?? localizePiece(e.piece, locale).credit ?? ""}
            </span>
          </span>
          <span className="flex shrink-0 flex-col items-end gap-1">
            <StarChip stars={e.stars} />
            {best.grade && <GradeLetter grade={best.grade} className="text-lg leading-none" />}
          </span>
          <ChevronRightIcon className="size-4 shrink-0 text-zinc-500 md:hidden" aria-hidden />
        </button>
      </li>
    )
  }

  return (
    <div ref={list} data-song-list className="h-full overflow-y-auto px-3 py-4 md:py-6 md:pr-5 md:pl-6">
      <h1 className={cn(ENTER, "px-1 pb-4 text-3xl font-bold tracking-tight slide-in-from-right-4")}>Músicas</h1>
      {sections.map(({ title, entries: list }, s) => {
        const before = sections.slice(0, s).reduce((n, x) => n + x.entries.length + 1, 0)
        return (
          <section key={title} aria-label={title}>
            <h2
              className={cn(
                ENTER,
                "flex items-baseline justify-between px-1 pb-2 text-xs font-semibold tracking-[0.14em] text-zinc-400 uppercase",
                s > 0 && "pt-6"
              )}
              style={stagger(before)}
            >
              {title}
              {s > 0 && <span className="tracking-normal text-zinc-500 tabular-nums">{list.length}</span>}
            </h2>
            <ol className="flex flex-col gap-2">{list.map((e, i) => card(e, before + 1 + i))}</ol>
          </section>
        )
      })}

      <h2
        className={cn(ENTER, "px-1 pt-6 pb-2 text-xs font-semibold tracking-[0.14em] text-zinc-400 uppercase")}
        style={stagger(entries.length - mine.length + sections.length)}
      >
        Suas músicas
      </h2>
      <ol className="flex flex-col gap-2">
        {mine.map((e, i) => card(e, entries.length - mine.length + sections.length + 1 + i))}
        <li className={cn(ENTER, "slide-in-from-right-8")} style={stagger(entries.length + sections.length + 1)}>
          <button
            type="button"
            aria-current={current === IMPORT}
            onClick={() => onPick(IMPORT)}
            className={cn(
              "flex w-full items-center gap-3 rounded-xl border border-dashed p-2 pr-3 text-left transition-[translate,scale,background-color,border-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] outline-none focus-visible:ring-2 focus-visible:ring-white/60 active:scale-[0.98]",
              current === IMPORT
                ? "border-amber-400/80 bg-amber-400/10 md:-translate-x-3"
                : "border-white/15 hover:border-white/30 hover:bg-white/[0.03]"
            )}
          >
            <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg bg-white/5">
              <FilePlus2Icon className="size-5 text-amber-400" aria-hidden />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="font-semibold">Importar MIDI</span>
              <span className="truncate text-xs text-zinc-400">Traga um arquivo do seu dispositivo</span>
            </span>
          </button>
        </li>
      </ol>
    </div>
  )
}

// ------------------------------------------------------------------ the picked song

function SongSetup({
  entry,
  onPlay,
  onBack,
  onDeleted,
}: {
  entry: SongEntry
  onPlay: () => void
  onBack: () => void
  onDeleted: () => void
}) {
  const { piece } = entry
  const { notes, options, hands, mode, speed, metronome, set } = useSongPractice(piece)
  const record = useSongs((s) => s.scores[scoreKey(piece.id, mode, hands, speed)])
  const remove = useSongs((s) => s.remove)
  const player = usePiecePlayer()
  const ratings = useMemo(
    () => Object.fromEntries(options.map((h) => [h, starRating(notes, h, piece.bpm * speed)])),
    [options, notes, piece.bpm, speed]
  )
  const locale = useLocale()
  const messages = useMessages()
  const display = localizePiece(piece, locale)
  const lesson = entry.lesson ? lessonById(entry.lesson, locale) : undefined
  const pct = Math.round(speed * 100)
  const setSpeed = (s: number) => set({ speed: Math.round(Math.max(0.25, Math.min(1.5, s)) * 100) / 100 })

  const start = () => {
    player.stop()
    onPlay()
  }

  return (
    // a new song slides its panel in, in layers; on a phone the whole panel comes in from the right
    <div className="flex min-h-full flex-col gap-5 px-4 pt-4 pb-0 max-md:animate-in max-md:fade-in max-md:slide-in-from-right-10 max-md:duration-300 md:px-8 md:pt-6">
      <Button variant="ghost" className="-ml-2 self-start text-zinc-300 hover:bg-white/10 md:hidden" onClick={onBack}>
        <ArrowLeftIcon data-icon="inline-start" /> {messages.nav.songs}
      </Button>

      {/* the song */}
      <header className={cn(ENTER, "relative overflow-hidden rounded-2xl bg-zinc-900/80 ring-1 ring-white/10 slide-in-from-left-6")}>
        <NoteArt notes={piece.notes} className="absolute inset-0 size-full origin-left animate-drift p-3 opacity-40" />
        <div className="absolute inset-0 bg-linear-to-r from-zinc-950 via-zinc-950/80 to-zinc-950/20" />
        <div className="relative flex flex-col gap-2 p-5 md:p-6">
          <p className={cn(ENTER, "text-xs font-semibold tracking-[0.14em] text-zinc-400 uppercase")} style={delay(60)}>
            {entry.level ? `Para começar · ${LEVEL[entry.level]}` : (entry.collection ?? "Sua música")}
          </p>
          <h2
            className={cn(ENTER, "text-3xl leading-tight font-bold tracking-tight text-balance slide-in-from-left-4 md:text-4xl")}
            style={delay(90)}
          >
            {display.title}
          </h2>
          {(display.credit || entry.fileName) && (
            <p className={cn(ENTER, "text-sm text-zinc-300")} style={delay(130)}>
              {display.credit ?? entry.fileName}
            </p>
          )}
          <div
            className={cn(ENTER, "flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-sm text-zinc-300 tabular-nums slide-in-from-bottom-1")}
            style={delay(170)}
          >
            <StarChip stars={ratings[hands] ?? 0} className="text-sm" />
            <span>
              <Counter value={Math.round(piece.bpm * speed)} duration={300} /> BPM
            </span>
            <span>{duration(piece, speed)}</span>
            <span>
              <Counter value={notes.filter((n) => hands === "both" || n.hand === hands).length} duration={300} /> notas
            </span>
          </div>
        </div>
      </header>

      {(display.about || lesson) && (
        <p className={cn(ENTER, "-mt-1 max-w-xl text-sm text-zinc-400")} style={delay(120)}>
          {display.about}
          {lesson && (
            <>
              {" "}
              {locale === "en" ? "Taught in lesson " : "Ensinada na lição "}
              <Link to={`/licao/${entry.lesson}`} className="text-zinc-200 underline-offset-4 hover:underline">
                {lesson.title}
              </Link>
              .
            </>
          )}
        </p>
      )}

      <Coach goal={{kind:"song",id:piece.id,hands}} tip={mode==="listen"?"Ouça a primeira frase e observe a direção das notas.":mode==="wait"?"Siga a próxima nota. Vou esperar você acertar cada tecla.":"Acompanhe o pulso. Reduza o andamento se as notas chegarem cedo demais."}/>
      {/* how to play it */}
      <div className={cn(ENTER, "flex flex-col gap-2 slide-in-from-bottom-3")} style={delay(160)}>
        <h3 className="text-xs font-semibold tracking-[0.14em] text-zinc-400 uppercase">{messages.game.mode}</h3>
        <div role="radiogroup" aria-label={messages.game.mode} className="grid grid-cols-3 gap-2">
          {MODE_ORDER.map((m) => {
            const info = MODES[m]
            const Icon = info.icon
            const on = m === mode
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => set({ mode: m })}
                style={{ "--mode": info.color } as CSSProperties}
                className={cn(
                  "flex flex-col items-start gap-1 rounded-xl p-3 text-left ring-1 transition-[background-color,box-shadow,scale] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] outline-none focus-visible:ring-2 focus-visible:ring-white/60 active:scale-[0.97]",
                  on
                    ? "bg-white/10 shadow-[0_0_28px_-12px_var(--mode)] ring-2 ring-(--mode)"
                    : "bg-white/[0.03] ring-white/10 hover:bg-white/[0.07]"
                )}
              >
                <Icon
                  className={cn(
                    "size-5 transition-[scale,color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
                    on ? "scale-125 text-(--mode)" : "text-zinc-400"
                  )}
                  aria-hidden
                />
                <span className="text-sm font-semibold sm:text-base">{info.label}</span>
                <span className="text-xs text-zinc-400 max-sm:hidden">{info.desc}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className={cn(ENTER, "flex flex-wrap gap-x-8 gap-y-5 slide-in-from-bottom-3")} style={delay(210)}>
        {options.length > 1 && (
          <div className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold tracking-[0.14em] text-zinc-400 uppercase">Mãos</h3>
            <div role="radiogroup" aria-label="Mãos" className="flex gap-1.5">
              {options.map((h) => (
                <button
                  key={h}
                  type="button"
                  role="radio"
                  aria-checked={h === hands}
                  onClick={() => set({ hands: h })}
                  className={cn(
                    "flex flex-col items-start gap-1 rounded-lg px-3 py-2 ring-1 transition-[background-color,box-shadow,scale] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] outline-none focus-visible:ring-2 focus-visible:ring-white/60 active:scale-[0.96]",
                    h === hands ? "bg-white/10 ring-white/40" : "bg-white/[0.03] ring-white/10 hover:bg-white/[0.07]"
                  )}
                >
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    {h !== "left" && <span className="size-2 rounded-sm bg-sky-400" aria-hidden />}
                    {h !== "right" && <span className="size-2 rounded-sm bg-orange-400" aria-hidden />}
                    {HAND_LABEL[h]}
                  </span>
                  <StarChip stars={ratings[h] ?? 0} className="px-1.5 text-[11px]" />
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold tracking-[0.14em] text-zinc-400 uppercase">Andamento</h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1" role="group" aria-label="Andamento">
              <Button variant="outline" size="icon-lg" aria-label="Mais devagar" disabled={pct <= 25} onClick={() => setSpeed(speed - 0.05)}>
                <MinusIcon />
              </Button>
              <span className="flex min-w-[5.5rem] flex-col items-center leading-tight">
                <Counter value={Math.round(piece.bpm * speed)} duration={300} className="text-lg font-bold tabular-nums" />
                <span className="text-[11px] text-zinc-400 tabular-nums">BPM · {pct}%</span>
              </span>
              <Button variant="outline" size="icon-lg" aria-label="Mais rápido" disabled={pct >= 150} onClick={() => setSpeed(speed + 0.05)}>
                <PlusIcon />
              </Button>
            </div>
            <div className="flex gap-1">
              {SPEED_PRESETS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  aria-pressed={Math.abs(speed - s) < 0.001}
                  className="rounded-md px-2 py-1 text-xs font-semibold text-zinc-300 tabular-nums ring-1 ring-white/10 transition-[background-color,color,scale] duration-200 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/60 active:scale-95 aria-pressed:bg-white aria-pressed:text-zinc-900"
                >
                  {s === 1 ? "Original" : `${s * 100}%`}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold tracking-[0.14em] text-zinc-400 uppercase">Metrônomo</h3>
          <label className="flex h-9 items-center gap-2 text-sm text-zinc-300">
            <Switch checked={metronome} onCheckedChange={(v) => set({ metronome: v })} />
            <MetronomeIcon
              className={cn("size-4 transition-[color,rotate] duration-300", metronome ? "rotate-12 text-amber-300" : "")}
              aria-hidden
            />
            {metronome ? "Ligado" : "Desligado"}
          </label>
        </div>
      </div>

      {/* record and the big button, pinned to the bottom */}
      <div className="sticky bottom-0 mt-auto -mx-4 flex flex-col gap-3 bg-linear-to-t from-zinc-950 from-[calc(100%-1.75rem)] to-transparent px-4 pt-7 pb-4 md:-mx-8 md:px-8 md:pb-6">
        <p
          // the record of this mode / hands / tempo fades in each time one of them changes
          key={`${mode}:${hands}:${pct}:${record?.score ?? "-"}`}
          className="flex animate-in items-center gap-2 text-sm text-zinc-400 duration-300 fade-in slide-in-from-bottom-1"
        >
          <TrophyIcon className="size-4 shrink-0 text-amber-400" aria-hidden />
          {record ? (
            <span className="flex items-baseline gap-2 tabular-nums">
              <GradeLetter grade={record.grade} className="text-lg" />
              {mode === "rhythm" && (
                <span className="font-semibold text-zinc-100">
                  {record.score.toLocaleString(locale === "en" ? "en-US" : "pt-BR")} pts
                </span>
              )}
              <span>
                {Math.round(record.accuracy * 100)}% {messages.game.accuracyOf}
              </span>
            </span>
          ) : mode === "listen" ? (
            locale === "en" ? "Listen mode doesn’t set a record." : "Ouvir não vale recorde."
          ) : locale === "en" ? (
            "No record yet for this mode, hands, and tempo."
          ) : (
            "Nenhum recorde ainda com este modo, mãos e andamento."
          )}
        </p>
        <div className="flex items-center gap-2">
          <Button
            size="xl"
            onClick={start}
            className="h-14 flex-1 animate-breathe bg-amber-400 text-lg font-bold text-amber-950 shadow-[0_0_32px_-8px_rgba(251,191,36,0.8)] hover:-translate-y-0.5 hover:bg-amber-300 active:scale-[0.98]"
          >
            <PlayIcon data-icon="inline-start" className="fill-current" />{" "}
            {mode === "listen" ? messages.game.listen : locale === "en" ? "Play" : "Tocar"}
            <Kbd className="ml-1 bg-amber-950/15 text-amber-950 max-md:hidden">Enter</Kbd>
          </Button>

          <Button
            variant="outline"
            size="xl"
            className="h-14"
            aria-label={player.playing ? "Parar a prévia" : "Ouvir uma prévia"}
            onClick={() => (player.playing ? player.stop() : player.play(piece.notes, { bpm: piece.bpm, to: piece.meter * 4, speed }))}
          >
            {player.playing ? <SquareIcon /> : <Volume2Icon />}
            <span className="max-sm:hidden">{player.playing ? "Parar" : "Prévia"}</span>
          </Button>
          {entry.fileName && (
            <Button
              variant="ghost"
              size="xl"
              className="h-14 text-zinc-400 hover:bg-white/10 hover:text-rose-300"
              aria-label={`Apagar ${piece.title}`}
              onClick={() => {
                player.stop()
                remove(piece.id)
                toast(`“${piece.title}” foi apagada.`)
                onDeleted()
              }}
            >
              <Trash2Icon />
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ bring your own

function ImportSetup({ onBack, onSaved }: { onBack: () => void; onSaved: (id: string) => void }) {
  const [draft, setDraft] = useState<Draft | null>(null)
  const add = useSongs((s) => s.add)
  const player = usePiecePlayer()
  const unavailable = !useAdmin() && hiddenMusic(draft?.title)
  const usable = !unavailable && draft?.roles.some((r) => r !== "off")
  const build = (d: Draft, id: string) =>
    pieceFromMidi(d.data, d.roles, { id, title: d.title || d.fileName, simplify: d.simplify })

  return (
    <div className="flex flex-col gap-6 px-4 py-4 max-md:animate-in max-md:fade-in max-md:slide-in-from-right-10 max-md:duration-300 md:px-8 md:py-6">
      <Button variant="ghost" className="-ml-2 self-start text-zinc-300 hover:bg-white/10 md:hidden" onClick={onBack}>
        <ArrowLeftIcon data-icon="inline-start" /> Músicas
      </Button>
      <header className={cn(ENTER, "flex flex-col gap-2 slide-in-from-left-6")}>
        <p className="text-xs font-semibold tracking-[0.14em] text-zinc-400 uppercase">Suas músicas</p>
        <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Importar MIDI</h2>
        <p className="max-w-xl text-base text-zinc-400">
          Escolha um arquivo MIDI para praticar com o Meu Professor, uma mão de cada vez ou com as duas.
        </p>
      </header>

      {!draft ? (
        <div className={cn(ENTER, "flex flex-col items-start gap-3 slide-in-from-bottom-3")} style={delay(120)}>
          <MidiFilePicker onLoad={setDraft} />
          <p className="max-w-xl text-sm text-zinc-400">
            Procure o nome da música seguido de “piano MIDI”, ou exporte do MuseScore em Arquivo, Exportar, MIDI. Versões
            para piano solo funcionam melhor.
          </p>
        </div>
      ) : (
        <div className={cn(ENTER, "flex flex-col gap-6 rounded-2xl bg-white/[0.04] p-5 ring-1 ring-white/10 slide-in-from-bottom-4 md:p-6")}>
          <div className="flex items-center gap-3 text-sm text-zinc-400">
            <FileMusicIcon className="size-5 text-amber-400" aria-hidden />
            {draft.fileName}
          </div>
          <label className="flex flex-col gap-2">
            <span className="text-lg font-medium">Nome da música</span>
            <input
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              className="h-12 rounded-lg border bg-background px-3 text-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
          <div className="flex flex-col gap-3">
            <p className="text-lg font-medium">Qual mão toca cada parte?</p>
            <p className="text-sm text-zinc-400">
              Já deixei um palpite. “Dividir” reparte as notas entre as duas mãos, seguindo a região do teclado onde cada
              mão está tocando.
            </p>
            <PartRoles draft={draft} onChange={setDraft} />
          </div>
          <label className="flex items-start gap-3">
            <Switch checked={draft.simplify} onCheckedChange={(v) => setDraft({ ...draft, simplify: v })} className="mt-1" />
            <span className="flex flex-col">
              <span className="text-lg">Simplificar</span>
              <span className="text-sm text-zinc-400">
                Uma nota de cada vez em cada mão: a mais aguda na direita, a mais grave na esquerda.
              </span>
            </span>
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              size="xl"
              disabled={!usable}
              onClick={() => {
                player.stop()
                const piece = build(draft, `u-${Date.now().toString(36)}`)
                add({ piece, fileName: draft.fileName, addedAt: Date.now() })
                setDraft(null)
                onSaved(piece.id)
              }}
            >
              Salvar na lista
            </Button>
            <Button
              variant="outline"
              size="xl"
              disabled={!usable}
              onClick={() => {
                if (player.playing) return player.stop()
                const p = build(draft, "preview")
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
                setDraft(null)
              }}
            >
              Cancelar
            </Button>
          </div>
          {!usable && <p className="animate-in text-base text-rose-400 fade-in slide-in-from-top-1">{unavailable ? "Esta música está indisponível." : "Escolha uma mão para pelo menos uma parte."}</p>}
        </div>
      )}
    </div>
  )
}
