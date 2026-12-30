import { MoonIcon, SunIcon } from "lucide-react"
import type { MouseEvent } from "react"
import { flushSync } from "react-dom"
import { reducedMotion } from "@/lib/motion"
import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"

export function ThemeToggle() {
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
