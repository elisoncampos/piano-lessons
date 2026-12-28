import { PlugIcon, UsbIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { connectMidi, useMidi } from "@/lib/midi/midi"
import { useSettings } from "@/store/settings"

function ActivityLight({ on }: { on: boolean }) {
  const last = useMidi((s) => s.lastActivity)
  return (
    <span className="relative flex size-2">
      {last > 0 && (
        <span
          key={last}
          className="absolute inline-flex size-full animate-[ping_0.5s_ease-out_1] rounded-full bg-emerald-400"
        />
      )}
      <span
        className={cn(
          "relative inline-flex size-2 rounded-full",
          on ? "bg-emerald-500" : "bg-amber-500"
        )}
      />
    </span>
  )
}

export function MidiStatus() {
  const { status, inputs, error } = useMidi()
  const midiInput = useSettings((s) => s.midiInput)
  const set = useSettings((s) => s.set)
  const connected = inputs.filter((i) => i.connected)

  if (status === "idle" || status === "requesting") {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => void connectMidi()}
        disabled={status === "requesting"}
      >
        <PlugIcon data-icon="inline-start" />
        <span className="max-[530px]:sr-only">{status === "requesting" ? "Conectando…" : "Conectar MIDI"}</span>
      </Button>
    )
  }

  const label =
    status === "unsupported"
      ? "MIDI indisponível"
      : status === "denied"
        ? "MIDI bloqueado"
        : connected.length === 0
          ? "Nenhum teclado"
          : midiInput !== "all"
            ? (inputs.find((i) => i.id === midiInput)?.name ?? "Teclado")
            : connected.length === 1
              ? connected[0].name
              : `${connected.length} dispositivos`

  const items = [
    { value: "all", label: "Todos os dispositivos" },
    ...inputs.map((i) => ({
      value: i.id,
      label: i.name + (i.connected ? "" : " (desconectado)"),
    })),
  ]

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button variant="outline" size="sm" className="max-w-52" aria-label={"Teclado MIDI · " + label}>
            {status === "ready" ? (
              <ActivityLight on={connected.length > 0} />
            ) : (
              <span className="size-2 rounded-full bg-rose-500" />
            )}
            <span className="truncate max-[530px]:sr-only">{label}</span>
          </Button>
        }
      />
      <PopoverContent align="end" className="w-80">
        <PopoverHeader>
          <PopoverTitle className="flex items-center gap-2">
            <UsbIcon className="size-4" /> Teclado MIDI
          </PopoverTitle>
          {status === "unsupported" && (
            <PopoverDescription>
              Este navegador não tem Web MIDI. Use Chrome, Edge, Opera ou Firefox
              (o Safari não suporta). Enquanto isso, dá pra tocar com o mouse ou
              com o teclado do computador.
            </PopoverDescription>
          )}
          {status === "denied" && (
            <PopoverDescription>
              O acesso ao MIDI foi negado{error ? ` (${error})` : ""}. Libere em
              Configurações do site → MIDI (ícone de cadeado na barra de
              endereço) e recarregue a página.
            </PopoverDescription>
          )}
          {status === "ready" && connected.length === 0 && (
            <PopoverDescription>
              Nenhum dispositivo conectado. Plugue o teclado via USB — ele
              aparece aqui automaticamente.
            </PopoverDescription>
          )}
          {status === "ready" && connected.length > 0 && (
            <PopoverDescription>
              Tudo certo! Toque qualquer nota: a luz verde pisca a cada mensagem
              recebida.
            </PopoverDescription>
          )}
        </PopoverHeader>
        {status === "ready" && inputs.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Ouvir entrada de
            </span>
            <Select
              items={items}
              value={midiInput}
              onValueChange={(v) => set({ midiInput: String(v ?? "all") })}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {items.map((it) => (
                  <SelectItem key={it.value} value={it.value}>
                    {it.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {status === "denied" && (
          <Button size="sm" variant="secondary" onClick={() => void connectMidi()}>
            Tentar de novo
          </Button>
        )}
      </PopoverContent>
    </Popover>
  )
}
