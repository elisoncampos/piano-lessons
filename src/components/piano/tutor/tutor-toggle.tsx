import { HandIcon } from "lucide-react"

import { useMessages } from "@/i18n"
import { cn } from "@/lib/utils"
import { useSettings } from "@/store/settings"

export function TutorToggle({ compact = false }: { compact?: boolean }) {
  const enabled = useSettings((s) => s.handTutor)
  const m = useMessages()
  return (
    <button
      type="button"
      aria-label={m.game.handTutorShort}
      title={enabled ? m.game.handTutorHide : m.game.handTutorShow}
      aria-pressed={enabled}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-md font-medium text-zinc-400 transition-colors hover:bg-white/10 hover:text-white aria-pressed:text-amber-400",
        compact ? "size-9" : "h-6 px-1.5"
      )}
      onClick={() => useSettings.getState().set({ handTutor: !enabled })}
    >
      <HandIcon className={compact ? "size-4" : "size-3.5"} />
      {!compact && m.game.handTutorShort}
    </button>
  )
}
