import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"
import { formatNote, isBlack, rootSpellings, ROOT_PCS } from "@/lib/music/notes"
import { useSettings } from "@/store/settings"

interface RootPickerProps {
  value: number
  onChange: (pc: number) => void
  className?: string
}

/** The 12 possible tonics laid out like piano keys (naturals light, accidentals dark). */
export function RootPicker({ value, onChange, className }: RootPickerProps) {
  const notation = useSettings((s) => s.notation)
  return (
    <ToggleGroup
      value={[String(value)]}
      onValueChange={(v) => {
        if (v[0] !== undefined) onChange(Number(v[0]))
      }}
      spacing={1}
      className={cn("flex-wrap", className)}
      aria-label="Tônica"
    >
      {ROOT_PCS.map((pc) => {
        const spellings = rootSpellings(pc)
        const black = isBlack(pc)
        return (
          <ToggleGroupItem
            key={pc}
            value={String(pc)}
            variant="outline"
            className={cn(
              "h-12 min-w-12 flex-col gap-0.5 px-1.5 leading-none duration-300 active:scale-95",
              black && "bg-muted/60 dark:bg-muted/40",
              "aria-pressed:border-amber-500 aria-pressed:bg-amber-400 aria-pressed:text-amber-950 aria-pressed:hover:bg-amber-400 dark:aria-pressed:bg-amber-400"
            )}
          >
            {spellings.length === 1 ? (
              <span className="text-base font-semibold">
                {formatNote(spellings[0], notation)}
              </span>
            ) : (
              spellings.map((s) => (
                <span key={s.letter + s.acc} className="text-xs font-semibold">
                  {formatNote(s, notation)}
                </span>
              ))
            )}
          </ToggleGroupItem>
        )
      })}
    </ToggleGroup>
  )
}
