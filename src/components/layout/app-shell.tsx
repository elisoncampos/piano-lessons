import { ChartNoAxesCombinedIcon, CloudAlertIcon, MoonIcon, SunIcon } from "lucide-react"
import { useEffect, type MouseEvent } from "react"
import { flushSync } from "react-dom"
import { NavLink, Outlet, useLocation } from "react-router"

import { staticSite, useAccount } from "@/store/account"
import { useJournal } from "@/store/journal"
import { points } from "../../../shared/journey"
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
  { to: "/partitura", label: "Partitura" },
  { to: "/musicas", label: "Músicas" },
  { to: "/acordes", label: "Técnica" },
  { to: "/livre", label: "Tocar livre" },
]
const technique = [
  ["/acordes", "Acordes"],
  ["/escalas", "Escalas"],
  ["/treino", "Desafios"],
]
function navIndex(path: string) {
  if (path.startsWith("/licao/ler-")) return 1
  if (technique.some(([to]) => path === to)) return 3
  return NAV.findIndex((n) => n.to !== "/" && path.startsWith(n.to))
}
function Logo() {
  return (
    <div className="flex items-center gap-2">
      <svg viewBox="0 0 28 20" className="h-5 w-7" aria-hidden>
        <rect
          x="0.5"
          y="0.5"
          width="27"
          height="19"
          rx="3"
          className="fill-background stroke-foreground/70"
        />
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
    theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches)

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
    root.style.setProperty(
      "--vt-r",
      `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`
    )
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
        <SunIcon key="sun" className="animate-in duration-500 fade-in spin-in-90" />
      ) : (
        <MoonIcon key="moon" className="animate-in duration-500 -spin-in-90 fade-in" />
      )}
    </Button>
  )
}

function AccountLinks() {
  const { user, status } = useAccount()
  const journal = useJournal((s) => s.journal)
  const xp = Object.values(journal.days).reduce((sum, day) => sum + points(day), 0)
  const warning = ["offline", "expired", "conflict"].includes(status)
  return (
    <>
      <NavLink
        aria-label="Progresso"
        to="/progresso"
        className={({ isActive }) =>
          cn(
            "inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium hover:bg-muted",
            isActive && "bg-amber-500/15"
          )
        }
      >
        <ChartNoAxesCombinedIcon className="size-4 text-amber-500" />
        <span className="hidden sm:inline">Progresso</span>
        {xp > 0 && (
          <span className="hidden text-xs text-amber-700 tabular-nums min-[430px]:inline dark:text-amber-400">
            {xp} XP
          </span>
        )}
      </NavLink>
      {!staticSite && (
        <NavLink
          to="/conta"
          aria-label={user ? "Minha conta" : "Entrar"}
          title={user?.name ?? "Entrar"}
          className={cn(
            "relative grid h-8 place-items-center text-sm font-semibold",
            user
              ? "size-8 rounded-full bg-indigo-200 text-indigo-950"
              : "rounded-lg bg-foreground px-3 text-background"
          )}
        >
          {user ? user.name[0].toUpperCase() : "Entrar"}
          {warning && (
            <CloudAlertIcon className="absolute -right-1 -bottom-1 size-4 rounded-full bg-background text-orange-500" />
          )}
        </NavLink>
      )}
    </>
  )
}

function Instruments() {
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

  return <KeyboardDock />
}

export function AppShell() {
  const { pathname } = useLocation()
  const here = navIndex(pathname)
  const active = pathname.startsWith("/licao/") || pathname === "/nivel" ? Math.max(0, here) : here
  const accountPage = pathname === "/conta" || pathname === "/progresso"
  const { status, message } = useAccount()
  return (
    <TooltipProvider>
      <div className="flex h-svh flex-col">
        {/* named so it holds still while the screen under it changes (songs ⇄ song) */}
        <header className="flex shrink-0 flex-wrap items-center gap-x-1 border-b px-2 [view-transition-name:app-header] sm:gap-x-3 sm:px-4">
          <Logo />
          <nav className="order-last -mb-px flex h-11 w-full min-w-0 items-stretch justify-between gap-0.5 overflow-x-auto sm:justify-start sm:gap-1 lg:order-none lg:h-14 lg:w-auto lg:flex-1">
            {NAV.map((n, i) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                aria-current={i === active ? "page" : undefined}
                // the page slides the way the menu goes (index.css)
                viewTransition
                onClick={() =>
                  (document.documentElement.dataset.vt = i > here ? "next" : i < here ? "prev" : "fade")
                }
                className={({ isActive }) =>
                  cn(
                    "relative flex items-center border-b-2 border-transparent px-1 text-xs whitespace-nowrap transition-colors duration-300 min-[440px]:px-2 min-[440px]:text-sm sm:px-3",
                    isActive || i === active
                      ? "font-medium text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {n.label}
                    {(isActive || i === active) && (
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
          <div className="ml-auto flex h-14 shrink-0 items-center gap-0.5 sm:gap-1 lg:ml-0">
            {!accountPage && <MidiStatus />}
            <SettingsPanel />
            <ThemeToggle />
            <AccountLinks />
          </div>
        </header>
        {active === 3 && (
          <nav
            className="flex shrink-0 items-center justify-center gap-1 border-b bg-card py-1.5"
            aria-label="Técnica"
          >
            {technique.map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  cn(
                    "rounded-lg px-4 py-1.5 text-sm font-medium",
                    isActive
                      ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                      : "text-muted-foreground hover:bg-muted"
                  )
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
        )}
        {message && status !== "saving" && pathname !== "/conta" && (
          <NavLink to="/conta" className="bg-amber-500/15 px-3 py-1 text-center text-xs" role="status">
            {message} Ver conta →
          </NavLink>
        )}
        <main className="min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </main>
        {!accountPage && <Instruments />}
      </div>
      <Toaster position="top-center" />
    </TooltipProvider>
  )
}
