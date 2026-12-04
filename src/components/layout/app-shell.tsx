import { MoonIcon, SunIcon } from "lucide-react"
import { useEffect } from "react"
import { NavLink, Outlet } from "react-router"

import { KeyboardDock } from "@/components/piano/keyboard-dock"
import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useComputerKeyboard } from "@/hooks/use-computer-keyboard"
import { cn } from "@/lib/utils"
import { synth } from "@/lib/audio/synth"
import { connectMidi } from "@/lib/midi/midi"
import { MidiStatus } from "./midi-status"
import { SettingsPanel } from "./settings-panel"

const NAV = [
  { to: "/", label: "Aprender", end: true },
  { to: "/musicas", label: "Músicas" },
  { to: "/livre", label: "Tocar livre" },
  { to: "/acordes", label: "Acordes" },
  { to: "/escalas", label: "Escalas" },
  { to: "/treino", label: "Treino" },
]

function Logo() {
  return (
    <div className="flex items-center gap-2">
      <svg viewBox="0 0 28 20" className="h-5 w-7" aria-hidden>
        <rect x="0.5" y="0.5" width="27" height="19" rx="3" className="fill-background stroke-foreground/70" />
        <rect x="5" y="0.5" width="4" height="11" rx="1" className="fill-foreground" />
        <rect x="12" y="0.5" width="4" height="11" rx="1" className="fill-amber-500" />
        <rect x="19" y="0.5" width="4" height="11" rx="1" className="fill-foreground" />
      </svg>
      <span className="text-base font-semibold tracking-tight">Tônica</span>
    </div>
  )
}

function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const isDark =
    theme === "dark" ||
    (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches)
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Alternar tema"
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      {isDark ? <SunIcon /> : <MoonIcon />}
    </Button>
  )
}

export function AppShell() {
  useComputerKeyboard()

  useEffect(() => {
    void connectMidi()
    // browsers only start audio after a user gesture
    const unlock = () => synth.unlock()
    window.addEventListener("pointerdown", unlock, { once: true })
    window.addEventListener("keydown", unlock, { once: true })
    return () => {
      window.removeEventListener("pointerdown", unlock)
      window.removeEventListener("keydown", unlock)
    }
  }, [])

  return (
    <TooltipProvider>
      <div className="flex h-svh flex-col">
        <header className="flex shrink-0 flex-wrap items-center gap-x-4 border-b px-4">
          <Logo />
          <nav className="-mb-px order-last flex h-11 w-full min-w-0 items-stretch gap-1 overflow-x-auto md:order-none md:h-14 md:w-auto md:flex-1">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  cn(
                    "flex items-center border-b-2 px-3 text-sm whitespace-nowrap transition-colors",
                    isActive
                      ? "border-amber-500 font-medium text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex h-14 shrink-0 items-center gap-1 md:ml-0">
            <MidiStatus />
            <SettingsPanel />
            <ThemeToggle />
          </div>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </main>
        <KeyboardDock />
      </div>
      <Toaster position="top-center" />
    </TooltipProvider>
  )
}
