import { create } from "zustand"
import { persist } from "zustand/middleware"

import type { Locale } from "@/i18n/locales"

interface LocalePrefs {
  /** Last locale the learner used while signed in or browsing `/en`. */
  locale: Locale | null
  setLocale: (locale: Locale) => void
}

export const useLocalePrefs = create<LocalePrefs>()(
  persist(
    (set) => ({
      locale: null,
      setLocale: (locale) => set({ locale }),
    }),
    { name: "diatonica-locale-prefs", version: 1 }
  )
)
