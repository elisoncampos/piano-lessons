import { ChartNoAxesCombinedIcon, CloudAlertIcon } from "lucide-react"
import { useEffect } from "react"
import { Outlet, useLocation } from "react-router"
import { LanguageSwitch, Link, NavLink, Navigate, useBarePath, useLocale, useMessages, useT } from "@/i18n"

import { LoadingBar } from "./loading-bar"
import { returning, staticSite, useAccount } from "@/store/account"
import { useJournal } from "@/store/journal"
import { points } from "../../../shared/journey"
import { KeyboardDock } from "@/components/piano/keyboard-dock"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useComputerKeyboard } from "@/hooks/use-computer-keyboard"
import { cn } from "@/lib/utils"
import { synth } from "@/lib/audio/synth"
import { connectMidi } from "@/lib/midi/midi"
import { ThemeToggle } from "./theme-toggle"
import { Brand } from "./brand"
import { MidiStatus } from "./midi-status"
import { SettingsPanel } from "./settings-panel"

function navIndex(path: string) {
  if (path.startsWith("/licao/ler-")) return 1
  if (["/acordes", "/escalas", "/treino"].some((to) => path === to)) return 3
  const order = ["/aprender", "/partitura", "/musicas", "/acordes", "/livre"]
  return order.findIndex((to) => path.startsWith(to))
}

function AccountLinks() {
  const { user, status } = useAccount()
  const journal = useJournal((s) => s.journal)
  const t = useT()
  const xp = Object.values(journal.days).reduce((sum, day) => sum + points(day), 0)
  const warning = ["offline", "expired", "conflict"].includes(status)
  return (
    <>
      <NavLink
        aria-label={t("nav.progress")}
        to="/progresso"
        className={({ isActive }) =>
          cn(
            "inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium hover:bg-muted",
            isActive && "bg-amber-500/15"
          )
        }
      >
        <ChartNoAxesCombinedIcon className="size-4 text-amber-500" />
        <span className="hidden sm:inline">{t("nav.progress")}</span>
        {xp > 0 && (
          <span className="hidden text-xs text-amber-700 tabular-nums min-[430px]:inline dark:text-amber-400">
            {xp} XP
          </span>
        )}
      </NavLink>
      {!staticSite && (
        <NavLink
          to="/conta"
          aria-label={user ? t("nav.account") : t("nav.signIn")}
          title={user?.name ?? t("nav.signIn")}
          className={cn(
            "relative grid h-8 place-items-center text-sm font-semibold",
            user
              ? "size-8 rounded-full bg-indigo-200 text-indigo-950"
              : "rounded-lg bg-foreground px-3 text-background"
          )}
        >
          {user ? user.name[0].toUpperCase() : t("nav.signIn")}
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
  const location = useLocation()
  const pathname = useBarePath()
  const locale = useLocale()
  const m = useMessages()
  const t = useT()
  const here = navIndex(pathname)
  const active = pathname.startsWith("/licao/") || pathname === "/nivel" ? Math.max(0, here) : here
  const accountPage = pathname === "/conta" || pathname === "/progresso"
  const { status, message, user, code, checkingSession } = useAccount()
  const publicPage = pathname === "/" || pathname === "/conta"
  if (checkingSession && (pathname !== "/" || returning)) return <LoadingBar />
  const signedIn = !!user && status !== "expired"
  if (!signedIn && !publicPage) {
    return <Navigate to="/conta" replace state={{ from: pathname + location.search + location.hash }} />
  }
  if (pathname === "/" || (pathname === "/conta" && (!signedIn || code))) {
    return (
      <TooltipProvider>
        <Outlet />
        <Toaster position="top-center" />
      </TooltipProvider>
    )
  }
  const NAV = [
    { to: "/aprender", label: m.nav.learn, end: true },
    { to: "/partitura", label: m.nav.reading },
    { to: "/musicas", label: m.nav.songs },
    { to: "/acordes", label: m.nav.technique },
    { to: "/livre", label: m.nav.freePlay },
  ]
  const technique = [
    ["/acordes", m.nav.chords],
    ["/escalas", m.nav.scales],
    ["/treino", m.nav.drills],
  ] as const
  return (
    <TooltipProvider>
      <div className="flex h-svh flex-col">
        {/* named so it holds still while the screen under it changes (songs ⇄ song) */}
        <header className="flex shrink-0 flex-wrap items-center gap-x-1 border-b px-2 [view-transition-name:app-header] sm:gap-x-3 sm:px-4">
          <Link to="/" className="shrink-0">
            <Brand className="w-24 min-[400px]:w-28 sm:w-[128px]" />
          </Link>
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
            <LanguageSwitch className="hidden sm:inline-flex" />
            <ThemeToggle />
            <AccountLinks />
          </div>
        </header>
        {active === 3 && (
          <nav
            className="flex shrink-0 items-center justify-center gap-1 border-b bg-card py-1.5"
            aria-label={t("nav.techniqueNav")}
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
            {message} {t("nav.seeAccount")}
          </NavLink>
        )}
        <main className="min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </main>
        {!accountPage && <Instruments />}
      </div>
      <Toaster position="top-center" />
      <span className="sr-only" data-locale={locale} />
    </TooltipProvider>
  )
}
