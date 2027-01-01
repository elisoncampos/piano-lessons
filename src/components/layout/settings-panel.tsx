import { Settings2Icon } from "lucide-react"
import type { ReactNode } from "react"

import { Segmented } from "@/components/music/segmented"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { useLocale, useMessages } from "@/i18n"
import { synth } from "@/lib/audio/synth"
import { useSettings, type KeyboardSize } from "@/store/settings"

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex min-w-0 flex-col">
        <span className="text-sm">{label}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

const SIZES: KeyboardSize[] = [25, 37, 49, 61, 76, 88]

export function SettingsPanel() {
  const s = useSettings()
  const m = useMessages()
  const locale = useLocale()
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button variant="ghost" size="icon" aria-label={m.settings.title}>
            <Settings2Icon />
          </Button>
        }
      />
      <PopoverContent align="end" className="max-h-[80svh] w-[22rem] gap-3 overflow-y-auto">
        <PopoverHeader>
          <PopoverTitle>{m.settings.title}</PopoverTitle>
        </PopoverHeader>
        <Row label={m.auth.language}>
          <Segmented
            value={locale}
            onChange={(next) => {
              const bare = location.pathname.replace(/^\/en(?=\/|$)/, "") || "/"
              const target = next === "en" ? (bare === "/" ? "/en" : "/en" + bare) : bare
              location.assign(target + location.search + location.hash)
            }}
            options={[
              { value: "pt-BR", label: "PT" },
              { value: "en", label: "EN" },
            ]}
          />
        </Row>
        <Row label={m.settings.noteNames}>
          <Segmented
            value={s.notation}
            onChange={(notation) => s.set({ notation })}
            options={[
              { value: "letter", label: "C D E" },
              { value: "solfege", label: "Dó Ré Mi" },
            ]}
          />
        </Row>
        <Row label={m.settings.chordSymbols} hint={m.settings.chordHint}>
          <Segmented
            value={s.chordStyle}
            onChange={(chordStyle) => s.set({ chordStyle })}
            options={[
              { value: "br", label: "C7M" },
              { value: "intl", label: "Cmaj7" },
            ]}
          />
        </Row>
        <Separator />
        <Row label={m.settings.keyboardKeys} hint={m.settings.keyboardHint}>
          <Segmented
            value={String(s.keyboardSize)}
            onChange={(v) => s.set({ keyboardSize: Number(v) as KeyboardSize })}
            options={SIZES.map((n) => ({ value: String(n), label: n }))}
          />
        </Row>
        <Row label={m.settings.keyLabels}>
          <Segmented
            value={s.keyLabels}
            onChange={(keyLabels) => s.set({ keyLabels })}
            options={[
              { value: "none", label: m.settings.labelsNone },
              { value: "c", label: m.settings.labelsC },
              { value: "all", label: m.settings.labelsAll },
            ]}
          />
        </Row>
        <Row label={m.settings.handTutor} hint={m.settings.handTutorHint}>
          <Switch
            aria-label={m.settings.handTutor}
            checked={s.handTutor}
            onCheckedChange={(handTutor) => s.set({ handTutor })}
          />
        </Row>
        <Row label={m.settings.dockHeight}>
          <Segmented
            value={s.dockHeight}
            onChange={(dockHeight) => s.set({ dockHeight })}
            options={[
              { value: "sm", label: locale === "en" ? "S" : "P" },
              { value: "md", label: "M" },
              { value: "lg", label: locale === "en" ? "L" : "G" },
            ]}
          />
        </Row>
        <Separator />
        <Row label={m.settings.sound} hint={m.settings.soundHint}>
          <Switch
            checked={s.sound}
            onCheckedChange={(sound) => {
              synth.unlock()
              s.set({ sound })
            }}
          />
        </Row>
        <Row label={m.settings.midiEcho} hint={m.settings.midiEchoHint}>
          <Switch
            checked={s.midiEcho}
            disabled={!s.sound}
            onCheckedChange={(midiEcho) => {
              synth.unlock()
              s.set({ midiEcho })
            }}
          />
        </Row>
        <Row label={m.settings.volume}>
          <div className="w-36 py-2">
            <Slider
              min={0}
              max={1}
              step={0.05}
              value={[s.volume]}
              onValueChange={(v) => s.set({ volume: Array.isArray(v) ? v[0] : v })}
              aria-label={m.settings.volume}
            />
          </div>
        </Row>
      </PopoverContent>
    </Popover>
  )
}
