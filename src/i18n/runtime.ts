import type { Locale } from "./locales"

let current: Locale = "pt-BR"

/** Non-React helpers (music copy, API toasts) read the active locale here. */
export function setRuntimeLocale(locale: Locale) {
  current = locale
}

export function runtimeLocale(): Locale {
  return current
}
