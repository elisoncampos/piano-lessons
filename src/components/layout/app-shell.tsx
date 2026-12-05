import { MoonIcon, SunIcon } from "lucide-react"
import { useEffect, type MouseEvent } from "react"
import { flushSync } from "react-dom"
import { NavLink, Outlet, useLocation } from "react-router"

import { reducedMotion } from "@/lib/motion"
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

/** Where a path sits in the menu (a lesson counts as "Aprender", a song as "Músicas"). */
function navIndex(path: string) {
  if (path.startsWith("/licao")) return 0
  const i = NAV.findIndex((n) => n.to !== "/" && path.startsWith(n.to))
  return i < 0 ? 0 : i
}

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

  // the new theme spreads from the button in a circle (see index.css)
  const toggle = (e: MouseEvent<HTMLElement>) => {
    const next = isDark ? "light" : "dark"
    if (!document.startViewTransition || reducedMotion()) return setTheme(next)
    const root = document.documentElement
    const r = e.currentTarget.getBoundingClientRect()
    const x = r.left + r.width / 2
    const y = r.top + r.height / 2
    root.style.setProperty("--vt-x", `${x}px`)
    root.style.setProperty("--vt-y", `${y}px`)
    root.style.setProperty("--vt-r", `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`)
    root.dataset.vt = "theme"
    document.startViewTransition(() => {
      flushSync(() => setTheme(next))
      root.classList.remove("light", "dark")
      root.classList.add(next)
    })
  }

  return (
    <Button variant="ghost" size="icon" aria-label="Alternar tema" onClick={toggle}>
      {isDark ? (
        <SunIcon key="sun" className="animate-in duration-500 spin-in-90 fade-in" />
      ) : (
        <MoonIcon key="moon" className="animate-in duration-500 -spin-in-90 fade-in" />
      )}
    </Button>
  )
}

export function AppShell() {
  useComputerKeyboard()
  const here = navIndex(useLocation().pathname)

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
        {/* named so it holds still while the screen under it changes (songs ⇄ song) */}
        <header className="flex shrink-0 flex-wrap items-center gap-x-4 border-b px-4 [view-transition-name:app-header]">
          <Logo />
          <nav className="-mb-px order-last flex h-11 w-full min-w-0 items-stretch gap-1 overflow-x-auto md:order-none md:h-14 md:w-auto md:flex-1">
            {NAV.map((n, i) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                // the page slides the way the menu goes (index.css)
                viewTransition
                onClick={() => (document.documentElement.dataset.vt = i > here ? "next" : i < here ? "prev" : "fade")}
                className={({ isActive }) =>
                  cn(
                    "relative flex items-center border-b-2 border-transparent px-3 text-sm whitespace-nowrap transition-colors duration-300",
                    isActive ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground"
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {n.label}
                    {isActive && (
                      // named: between pages it glides from the old item to the new one
                      <span
                        aria-hidden
                        className="absolute inset-x-0 -bottom-0.5 h-0.5 bg-amber-500 [view-transition-name:nav-indicator]"
                      />
                    )}
                  </>
                )}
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
