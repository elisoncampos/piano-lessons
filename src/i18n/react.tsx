import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react"
import {
  Link as RouterLink,
  NavLink as RouterNavLink,
  Navigate as RouterNavigate,
  useLocation,
  type LinkProps,
  type NavigateProps,
  type NavLinkProps,
} from "react-router"

import { useLocalePrefs } from "@/store/locale-prefs"
import {
  barePath,
  localizePath,
  persistLocale,
  type Locale,
} from "./locales"
import { getMessages, translate, type MessageKey, type Messages } from "./messages"
import { setRuntimeLocale } from "./runtime"

const LocaleContext = createContext<Locale>("pt-BR")

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const setLocale = useLocalePrefs((s) => s.setLocale)
  setRuntimeLocale(locale)
  useEffect(() => {
    persistLocale(locale)
    setLocale(locale)
    setRuntimeLocale(locale)
    document.documentElement.lang = locale === "en" ? "en" : "pt-BR"
  }, [locale, setLocale])

  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>
}

export function useLocale() {
  return useContext(LocaleContext)
}

export function useMessages(): Messages {
  return getMessages(useLocale())
}

export function useT() {
  const locale = useLocale()
  return (key: MessageKey, vars?: Record<string, string | number>) => translate(locale, key, vars)
}

export function useBarePath() {
  return barePath(useLocation().pathname)
}

export function useLocaleLink() {
  const locale = useLocale()
  return (to: string) => localizePath(to, locale)
}

function localizeTo(to: LinkProps["to"], locale: Locale): LinkProps["to"] {
  if (typeof to === "string") return localizePath(to, locale)
  if (to && typeof to === "object" && "pathname" in to && typeof to.pathname === "string") {
    return { ...to, pathname: localizePath(to.pathname, locale) }
  }
  return to
}

export function Link({ to, ...props }: LinkProps) {
  const locale = useLocale()
  return <RouterLink {...props} to={localizeTo(to, locale)} />
}

export function NavLink({ to, ...props }: NavLinkProps) {
  const locale = useLocale()
  return <RouterNavLink {...props} to={localizeTo(to, locale)} />
}

export function Navigate({ to, ...props }: NavigateProps) {
  const locale = useLocale()
  const target = useMemo(() => localizeTo(to, locale), [to, locale])
  return <RouterNavigate {...props} to={target} />
}
