export const LOCALES = ["pt-BR", "en"] as const
export type Locale = (typeof LOCALES)[number]
export const DEFAULT_LOCALE: Locale = "pt-BR"
export const LOCALE_STORAGE_KEY = "diatonica-locale"
export const LOCALE_COOKIE = "diatonica-locale"

export function isLocale(value: unknown): value is Locale {
  return value === "pt-BR" || value === "en"
}

/** Strip a trailing slash except for the site root. */
export function normalizePath(pathname: string) {
  const path = pathname.replace(/\/+$/, "") || "/"
  return path.startsWith("/") ? path : "/" + path
}

/** Read the locale encoded in the URL path (`/en...` → en, otherwise pt-BR). */
export function localeFromPath(pathname: string): Locale {
  const path = normalizePath(pathname)
  return path === "/en" || path.startsWith("/en/") ? "en" : DEFAULT_LOCALE
}

/** Path without the `/en` prefix, suitable for route guards and analytics. */
export function barePath(pathname: string): string {
  const path = normalizePath(pathname)
  if (path === "/en") return "/"
  if (path.startsWith("/en/")) {
    const rest = path.slice(3)
    return rest.startsWith("/") ? rest : "/" + rest
  }
  return path
}

/** Prefix a site-absolute path with `/en` when needed. Keeps query/hash intact. */
export function localizePath(path: string, locale: Locale): string {
  if (!path || path.startsWith("http://") || path.startsWith("https://") || path.startsWith("mailto:")) {
    return path
  }
  const hash = path.includes("#") ? "#" + path.split("#").slice(1).join("#") : ""
  const withoutHash = hash ? path.slice(0, path.indexOf("#")) : path
  const query = withoutHash.includes("?") ? "?" + withoutHash.split("?").slice(1).join("?") : ""
  const pathname = normalizePath(withoutHash.split("?")[0] || "/")
  const bare = barePath(pathname)
  if (locale === "en") {
    const prefixed = bare === "/" ? "/en" : "/en" + bare
    return prefixed + query + hash
  }
  return bare + query + hash
}

export function readStoredLocale(): Locale | null {
  try {
    const value = localStorage.getItem(LOCALE_STORAGE_KEY)
    return isLocale(value) ? value : null
  } catch {
    return null
  }
}

export function readCookieLocale(): Locale | null {
  if (typeof document === "undefined") return null
  const match = document.cookie.match(/(?:^|;\s*)diatonica-locale=(pt-BR|en)(?:;|$)/)
  return match ? (match[1] as Locale) : null
}

export function persistLocale(locale: Locale) {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale)
  } catch {
    // Storage may be unavailable; cookie still helps crawlers and reloads.
  }
  const secure = typeof location !== "undefined" && location.protocol === "https:" ? "; Secure" : ""
  document.cookie =
    LOCALE_COOKIE + "=" + locale + "; Path=/; Max-Age=31536000; SameSite=Lax" + secure
}

/** Prefer the URL, then profile/storage hints. */
export function resolveLocale(pathname: string, preferred?: Locale | null): Locale {
  const fromUrl = localeFromPath(pathname)
  if (fromUrl === "en") return "en"
  return preferred && isLocale(preferred) ? preferred : DEFAULT_LOCALE
}
