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
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button variant="ghost" size="icon" aria-label="Configurações">
            <Settings2Icon />
          </Button>
        }
      />
      <PopoverContent align="end" className="max-h-[80svh] w-[22rem] gap-3 overflow-y-auto">
        <PopoverHeader>
          <PopoverTitle>Configurações</PopoverTitle>
        </PopoverHeader>
        <Row label="Nomes das notas">
          <Segmented
            value={s.notation}
            onChange={(notation) => s.set({ notation })}
            options={[
              { value: "letter", label: "C D E" },
              { value: "solfege", label: "Dó Ré Mi" },
            ]}
          />
        </Row>
        <Row label="Cifras" hint="Como escrever acordes com 7ª maior">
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
        <Row label="Teclas do teclado" hint="Igual ao seu controlador">
          <Segmented
            value={String(s.keyboardSize)}
            onChange={(v) => s.set({ keyboardSize: Number(v) as KeyboardSize })}
            options={SIZES.map((n) => ({ value: String(n), label: n }))}
          />
        </Row>
        <Row label="Nomes nas teclas">
          <Segmented
            value={s.keyLabels}
            onChange={(keyLabels) => s.set({ keyLabels })}
            options={[
              { value: "none", label: "Nenhum" },
              { value: "c", label: "Só Dó" },
              { value: "all", label: "Todas" },
            ]}
          />
        </Row>
        <Row label="Tutor 3D" hint="Mostra a posição dos dedos sobre as teclas">
          <Switch
            aria-label="Tutor 3D"
            checked={s.handTutor}
            onCheckedChange={(handTutor) => s.set({ handTutor })}
          />
        </Row>
        <Row label="Altura do teclado">
          <Segmented
            value={s.dockHeight}
            onChange={(dockHeight) => s.set({ dockHeight })}
            options={[
              { value: "sm", label: "P" },
              { value: "md", label: "M" },
              { value: "lg", label: "G" },
            ]}
          />
        </Row>
        <Separator />
        <Row label="Som" hint="Ao clicar ou usar o teclado do PC">
          <Switch
            checked={s.sound}
            onCheckedChange={(sound) => {
              synth.unlock()
              s.set({ sound })
            }}
          />
        </Row>
        <Row label="Som nas notas MIDI" hint="Ligue se o seu teclado não tem som próprio">
          <Switch
            checked={s.midiEcho}
            disabled={!s.sound}
            onCheckedChange={(midiEcho) => {
              synth.unlock()
              s.set({ midiEcho })
            }}
          />
        </Row>
        <Row label="Volume">
          <div className="w-36 py-2">
            <Slider
              min={0}
              max={1}
              step={0.05}
              value={[s.volume]}
              onValueChange={(v) => s.set({ volume: Array.isArray(v) ? v[0] : v })}
              aria-label="Volume"
            />
          </div>
        </Row>
      </PopoverContent>
    </Popover>
  )
}
