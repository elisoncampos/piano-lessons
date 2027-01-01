import { HeadphonesIcon, HourglassIcon, ZapIcon, type LucideIcon } from "lucide-react"

import { getMessages } from "@/i18n/messages"
import { runtimeLocale } from "@/i18n/runtime"
import type { GameMode } from "@/lib/game/song-game"
import type { Hands } from "@/lib/music/melody"

export type ModeInfo = { label: string; desc: string; long: string; icon: LucideIcon; color: string }

const ICONS: Record<GameMode, LucideIcon> = {
  listen: HeadphonesIcon,
  wait: HourglassIcon,
  rhythm: ZapIcon,
}

const COLORS: Record<GameMode, string> = {
  listen: "#38bdf8",
  wait: "#34d399",
  rhythm: "#fbbf24",
}

/** Localized song-mode copy for the current runtime locale. */
export function getModes(): Record<GameMode, ModeInfo> {
  const m = getMessages(runtimeLocale()).game
  return {
    listen: { label: m.listen, desc: m.listenDesc, long: m.listenLong, icon: ICONS.listen, color: COLORS.listen },
    wait: { label: m.wait, desc: m.waitDesc, long: m.waitLong, icon: ICONS.wait, color: COLORS.wait },
    rhythm: { label: m.rhythm, desc: m.rhythmDesc, long: m.rhythmLong, icon: ICONS.rhythm, color: COLORS.rhythm },
  }
}

/** @deprecated Prefer getModes() so labels follow the active locale. */
export const MODES: Record<GameMode, ModeInfo> = new Proxy({} as Record<GameMode, ModeInfo>, {
  get(_target, prop: string) {
    return getModes()[prop as GameMode]
  },
  ownKeys() {
    return ["listen", "wait", "rhythm"]
  },
  getOwnPropertyDescriptor() {
    return { enumerable: true, configurable: true }
  },
})

export const MODE_ORDER: GameMode[] = ["listen", "wait", "rhythm"]

export function handLabel(hands: Hands) {
  const m = getMessages(runtimeLocale()).game
  return { right: m.handRight, left: m.handLeft, both: m.handBoth }[hands]
}

/** @deprecated Prefer handLabel() */
export const HAND_LABEL: Record<Hands, string> = new Proxy({} as Record<Hands, string>, {
  get(_target, prop: string) {
    return handLabel(prop as Hands)
  },
  ownKeys() {
    return ["right", "left", "both"]
  },
  getOwnPropertyDescriptor() {
    return { enumerable: true, configurable: true }
  },
})
