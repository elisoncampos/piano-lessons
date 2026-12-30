import { useAdmin } from "@/store/account"
import { hiddenMusic } from "@/content/visibility"
import { UploadIcon } from "lucide-react"
import { useRef, type ReactNode } from "react"
import { toast } from "sonner"

import { Segmented } from "@/components/music/segmented"
import { Button } from "@/components/ui/button"
import { guessRoles, MidiError, parseMidi, type MidiData, type PartRole } from "@/lib/midi/smf"
import { joinList, midiLabel } from "@/lib/music"
import { useSettings } from "@/store/settings"

/** A MIDI file read but not saved yet. */
export interface Draft {
  fileName: string
  title: string
  data: MidiData
  roles: PartRole[]
  simplify: boolean
}

/** A button that opens the file chooser and reads the MIDI file. */
export function MidiFilePicker({
  onLoad,
  children = "Importar arquivo MIDI",
  variant = "default",
}: {
  onLoad: (d: Draft) => void
  children?: ReactNode
  variant?: "default" | "outline" | "ghost"
}) {
  const input = useRef<HTMLInputElement>(null)
  const admin = useAdmin()
  const read = async (file: File) => {
    try {
      if (!admin && hiddenMusic(file.name)) {
        toast.error("Esta música está indisponível.")
        return
      }
      const data = parseMidi(await file.arrayBuffer())
      onLoad({
        fileName: file.name,
        title: file.name.replace(/\.(mid|midi)$/i, "").replace(/[_-]+/g, " ").trim(),
        data,
        roles: guessRoles(data),
        simplify: true,
      })
    } catch (e) {
      toast.error(e instanceof MidiError ? e.message : "Não consegui ler esse arquivo.")
    }
  }
  return (
    <>
      <input
        ref={input}
        type="file"
        accept=".mid,.midi,audio/midi,audio/x-midi"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ""
          if (f) void read(f)
        }}
      />
      <Button size="xl" variant={variant} onClick={() => input.current?.click()}>
        <UploadIcon data-icon="inline-start" /> {children}
      </Button>
    </>
  )
}

const ROLE_OPTIONS: { value: PartRole; label: string }[] = [
  { value: "right", label: "Direita" },
  { value: "left", label: "Esquerda" },
  { value: "split", label: "Dividir" },
  { value: "off", label: "Não usar" },
]

/** One row per part of the file, each with the hand that plays it. */
export function PartRoles({ draft, onChange }: { draft: Draft; onChange: (d: Draft) => void }) {
  const notation = useSettings((s) => s.notation)
  return (
    <ul className="flex flex-col gap-3">
      {draft.data.parts.map((part, i) => {
        const lo = Math.min(...part.notes.map((n) => n.midi))
        const hi = Math.max(...part.notes.map((n) => n.midi))
        return (
          <li key={i} className="flex flex-col gap-2 border-t pt-3 text-left first:border-t-0 first:pt-0">
            <span className="flex flex-wrap items-baseline gap-x-3">
              <span className="text-lg">{part.name}</span>
              <span className="text-base text-muted-foreground">
                {part.channel === 9
                  ? "bateria"
                  : `${part.notes.length} notas, de ${midiLabel(lo, notation)} a ${midiLabel(hi, notation)}`}
              </span>
            </span>
            <Segmented
              value={draft.roles[i]}
              onChange={(role) => onChange({ ...draft, roles: draft.roles.map((r, j) => (j === i ? role : r)) })}
              options={ROLE_OPTIONS}
              size="lg"
              aria-label={`Mão para ${part.name}`}
              className="flex-wrap"
            />
          </li>
        )
      })}
    </ul>
  )
}

/** "Piano RH na direita e Piano LH na esquerda." */
export function rolesSummary(draft: Draft): string {
  const named = (role: PartRole) => draft.data.parts.filter((_, i) => draft.roles[i] === role).map((p) => p.name)
  const bits: string[] = []
  const right = named("right")
  const left = named("left")
  const split = named("split")
  if (right.length) bits.push(`${joinList(right)} na direita`)
  if (left.length) bits.push(`${joinList(left)} na esquerda`)
  if (split.length) bits.push(`${joinList(split)} dividido entre as mãos`)
  return bits.length ? `${joinList(bits)}.` : "Nenhuma parte escolhida."
}
