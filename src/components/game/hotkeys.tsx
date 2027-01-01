import { RotateCcwIcon } from "lucide-react"
import { useRef, useState, type ComponentProps, type ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { useHotkey } from "@/hooks/use-hotkey"
import { getMessages } from "@/i18n/messages"
import { runtimeLocale } from "@/i18n/runtime"
import { reducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"

/** Physical keys of the shortcuts used across the app. */
export const KEYS = {
  restart: { code: "KeyR", label: "R" },
  listen: {
    code: "Space",
    get label() {
      return getMessages(runtimeLocale()).game.space
    },
  },
  next: { code: ["Enter", "NumpadEnter"], label: "Enter" },
  hint: { code: "KeyV", label: "V" },
} as const

export type HotkeyName = keyof typeof KEYS

/** "KeyR" → "R", for aria-keyshortcuts */
const ariaKey = (code: string) => (code.startsWith("Key") ? code.slice(3) : code === "NumpadEnter" ? "Enter" : code)

/**
 * A key on the computer keyboard, drawn like one: it has a lip, and it sinks
 * (and lights up) while the key is held. Colors follow the text around it,
 * so it sits on any button. Hidden on touch screens.
 */
export function KeyCap({
  children,
  pressed = false,
  tone = "accent",
  size = "md",
  className,
}: {
  children: ReactNode
  pressed?: boolean
  /** accent: lights up amber when pressed; neutral: just fills in (for amber buttons) */
  tone?: "accent" | "neutral"
  size?: "sm" | "md"
  className?: string
}) {
  return (
    <kbd
      aria-hidden
      data-slot="keycap"
      data-pressed={pressed || undefined}
      className={cn(
        "pointer-events-none inline-flex shrink-0 items-center justify-center rounded-[5px] border border-current/20 bg-current/[0.07] font-sans leading-none font-semibold opacity-80 select-none pointer-coarse:hidden",
        "shadow-[0_2px_0_0_color-mix(in_oklab,currentColor_28%,transparent)] transition-[translate,box-shadow,background-color,border-color,color,opacity] duration-100 ease-out",
        "data-pressed:translate-y-[2px] data-pressed:opacity-100",
        tone === "accent"
          ? "data-pressed:border-amber-500 data-pressed:bg-amber-400 data-pressed:text-amber-950 data-pressed:shadow-[0_0_0_4px_rgb(251_191_36/0.28)]"
          : "data-pressed:bg-current/25 data-pressed:shadow-[0_0_0_3px_color-mix(in_oklab,currentColor_14%,transparent)]",
        size === "md" ? "h-6 min-w-6 px-1.5 text-xs" : "h-5 min-w-5 px-1 text-[11px]",
        className
      )}
    >
      {children}
    </kbd>
  )
}

type ButtonProps = Omit<ComponentProps<typeof Button>, "onClick" | "children">

/**
 * A button with a keyboard shortcut: the key does what the click does,
 * and its keycap at the end of the button sinks while the key is down.
 */
export function HotkeyButton({
  hotkey,
  onPress,
  disabled,
  keyTone,
  children,
  className,
  ...props
}: ButtonProps & {
  hotkey: HotkeyName
  onPress: () => void
  keyTone?: "accent" | "neutral"
  children: ReactNode
}) {
  const key = KEYS[hotkey]
  const codes = typeof key.code === "string" ? [key.code] : key.code
  // a press that went through keeps its keycap lit until the key is up,
  // even when it leaves the button disabled (a restart has nothing left to restart)
  const [fired, setFired] = useState(false)
  const down = useHotkey(
    key.code,
    !disabled &&
      (() => {
        setFired(true)
        onPress()
      })
  )
  if (fired && !down) setFired(false)
  const pressed = down && (fired || !disabled)
  return (
    <Button
      {...props}
      disabled={disabled}
      onClick={() => onPress()}
      aria-keyshortcuts={ariaKey(codes[0])}
      data-hotkey={pressed ? "down" : undefined}
      className={cn("data-[hotkey=down]:translate-y-px has-data-[slot=keycap]:pr-3", className)}
    >
      {children}
      <KeyCap pressed={pressed} tone={keyTone} size={props.size === "sm" || props.size === "default" ? "sm" : "md"} className="ml-1">
        {key.label}
      </KeyCap>
    </Button>
  )
}

/** Restart, also on R. The arrow spins once on each restart. */
export function RestartButton({
  onRestart,
  label,
  ...props
}: Omit<ComponentProps<typeof HotkeyButton>, "hotkey" | "onPress" | "children"> & {
  onRestart: () => void
  label?: ReactNode
}) {
  const icon = useRef<SVGSVGElement>(null)
  const text = label ?? getMessages(runtimeLocale()).game.restart
  const restart = () => {
    if (!reducedMotion())
      icon.current?.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(-360deg)" }], {
        duration: 560,
        easing: "cubic-bezier(0.16, 1, 0.3, 1)",
      })
    onRestart()
  }
  return (
    <HotkeyButton hotkey="restart" onPress={restart} {...props}>
      <RotateCcwIcon ref={icon} data-icon="inline-start" /> {text}
    </HotkeyButton>
  )
}
