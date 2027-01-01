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
import { useMessages, useT } from "@/i18n"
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
  const m = useMessages()
  const t = useT()

  if (status === "idle" || status === "requesting") {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => void connectMidi()}
        disabled={status === "requesting"}
      >
        <PlugIcon data-icon="inline-start" />
        <span className="max-[530px]:sr-only">
          {status === "requesting" ? m.midi.connecting : m.midi.connect}
        </span>
      </Button>
    )
  }

  const label =
    status === "unsupported"
      ? m.midi.unavailable
      : status === "denied"
        ? m.midi.blocked
        : connected.length === 0
          ? m.midi.none
          : midiInput !== "all"
            ? (inputs.find((i) => i.id === midiInput)?.name ?? m.midi.keyboard)
            : connected.length === 1
              ? connected[0].name
              : t("midi.devices", { count: connected.length })

  const items = [
    { value: "all", label: m.midi.allDevices },
    ...inputs.map((i) => ({
      value: i.id,
      label: i.name + (i.connected ? "" : m.midi.disconnected),
    })),
  ]

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button variant="outline" size="sm" className="max-w-52" aria-label={m.midi.title + " · " + label}>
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
            <UsbIcon className="size-4" /> {m.midi.title}
          </PopoverTitle>
          {status === "unsupported" && <PopoverDescription>{m.midi.unsupported}</PopoverDescription>}
          {status === "denied" && (
            <PopoverDescription>
              {t("midi.denied", { error: error ? ` (${error})` : "" })}
            </PopoverDescription>
          )}
          {status === "ready" && connected.length === 0 && (
            <PopoverDescription>{m.midi.noDevice}</PopoverDescription>
          )}
          {status === "ready" && connected.length > 0 && (
            <PopoverDescription>{m.midi.ready}</PopoverDescription>
          )}
        </PopoverHeader>
        {status === "ready" && inputs.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">{m.midi.listenFrom}</span>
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
            {m.midi.retry}
          </Button>
        )}
      </PopoverContent>
    </Popover>
  )
}
