import { HeadphonesIcon, HourglassIcon, ZapIcon, type LucideIcon } from "lucide-react"

import type { GameMode } from "@/lib/game/song-game"
import type { Hands } from "@/lib/music/melody"

export const MODES: Record<GameMode, { label: string; desc: string; long: string; icon: LucideIcon; color: string }> = {
  listen: {
    label: "Ouvir",
    desc: "O app toca, você assiste",
    long: "Ouça a música e acompanhe cada nota no teclado.",
    icon: HeadphonesIcon,
    color: "#38bdf8",
  },
  wait: {
    label: "No seu tempo",
    desc: "As notas esperam você",
    long: "Vou esperar você acertar cada nota. Sem pressa.",
    icon: HourglassIcon,
    color: "#34d399",
  },
  rhythm: {
    label: "No ritmo",
    desc: "Pontos, combo e nota",
    long: "Toque quando as notas chegarem à linha. Acertos seguidos multiplicam os pontos.",
    icon: ZapIcon,
    color: "#fbbf24",
  },
}

export const MODE_ORDER: GameMode[] = ["listen", "wait", "rhythm"]

export const HAND_LABEL: Record<Hands, string> = { right: "Direita", left: "Esquerda", both: "As duas" }
