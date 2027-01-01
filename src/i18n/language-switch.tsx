import { useLocale, localizePath, barePath } from "@/i18n"
import { useLocation } from "react-router"
import { cn } from "@/lib/utils"

/** Compact PT | EN control that keeps the current bare path when switching locales. */
export function LanguageSwitch({ className, tone = "muted" }: { className?: string; tone?: "muted" | "light" }) {
  const locale = useLocale()
  const { pathname, search, hash } = useLocation()
  const bare = barePath(pathname)
  const go = (next: "pt-BR" | "en") => {
    if (next === locale) return
    location.assign(localizePath(bare, next) + search + hash)
  }
  const idle = tone === "light" ? "text-white/55 hover:text-white" : "text-muted-foreground hover:text-foreground"
  const active = tone === "light" ? "text-white" : "text-foreground"
  return (
    <div className={cn("inline-flex items-center gap-1 text-xs font-semibold tracking-wide", className)} role="group" aria-label="Language">
      <button type="button" className={cn("px-1", locale === "pt-BR" ? active : idle)} onClick={() => go("pt-BR")}>
        PT
      </button>
      <span aria-hidden className={tone === "light" ? "text-white/35" : "text-muted-foreground/50"}>
        |
      </span>
      <button type="button" className={cn("px-1", locale === "en" ? active : idle)} onClick={() => go("en")}>
        EN
      </button>
    </div>
  )
}
