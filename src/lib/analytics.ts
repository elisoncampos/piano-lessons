import type { Activity } from "../../shared/journey"

const production = typeof location !== "undefined" && location.origin === "https://piano-lessons-delta.vercel.app"
const container = import.meta.env.VITE_GTM_ID?.trim() ?? (production ? "GTM-PQKPMTFC" : "")
export const configured = /^GTM-[A-Z0-9]+$/.test(container ?? "") && import.meta.env.VITE_TONICA_STATIC !== "1"
const preference = "diatonica-analytics-v1"
type Choice = "yes" | "no"
export function savedChoice(): Choice | null {
  try {
    const value = localStorage.getItem(preference)
    return value === "yes" || value === "no" ? value : null
  } catch {
    return null
  }
}

declare global {
  interface Window {
    "ga-disable-G-70800WT6LF"?: boolean
    dataLayer?: unknown[]
  }
}

let active = false
let loaded = false
let current = ""
let previous = ""
let lastVisit = ""

const measurementId = "G-70800WT6LF"

// The GTM Google Analytics tag consumes the native Google command queue.
function gtag(...args: unknown[]) {
  if (!args.length) return
  // eslint-disable-next-line prefer-rest-params
  window.dataLayer?.push(arguments)
}

export function setAnalytics(choice: Choice, persist = true) {
  if (!configured) return
  if (persist) {
    try {
      localStorage.setItem(preference, choice)
    } catch {
      // Apply this choice for the current document only.
    }
  }
  if (active === (choice === "yes")) return
  active = choice === "yes"
  window["ga-disable-G-70800WT6LF"] = !active
  const layer = (window.dataLayer ??= [])
  if (!loaded) {
    gtag("consent", "default", {
      ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "denied",
    })
  }
  gtag("consent", "update", { analytics_storage: active ? "granted" : "denied" })
  if (!active) {
    current = previous = lastVisit = ""
    return
  }
  if (loaded) return
  loaded = true
  gtag("set", { send_page_view: false, page_location: location.origin + "/", page_referrer: "" })
  layer.push({ "gtm.start": Date.now(), event: "gtm.js" })
  const script = document.createElement("script")
  script.async = true
  script.referrerPolicy = "origin"
  script.src = "https://www.googletagmanager.com/gtm.js?id=" + container
  document.head.append(script)
}

const screens = new Set(["/", "/aprender", "/nivel", "/musicas", "/livre", "/acordes", "/escalas", "/progresso", "/conta", "/treino", "/partitura"])
function bareAnalyticsPath(path: string) {
  if (path === "/en") return "/"
  if (path.startsWith("/en/")) return path.slice(3) || "/"
  return path
}
export function screenPath(path: string, search: string, signedIn: boolean) {
  const bare = bareAnalyticsPath(path)
  const params = new URLSearchParams(search)
  if (bare.startsWith("/licao/")) return "/licao/aula"
  if (bare.startsWith("/musicas/")) return "/musicas/player"
  if (!screens.has(bare)) return null
  if (bare === "/conta" && !signedIn) {
    return params.has("cadastro") ? "/cadastro" : params.has("recuperar") ? "/recuperar" : "/entrar"
  }
  if (["/musicas", "/acordes", "/escalas"].includes(bare) && params.has("plano")) return bare + "/plano"
  return bare
}

type Event =
  | { name: "page_view" | "daily_goal_reached" | "level_up" }
  | { name: "login" | "sign_up"; method: "email" }
  | { name: "cta_click"; action: "login" | "register" }
  | { name: "demo_control"; action: "play" | "pause" }
  | { name: "sheet_toggle"; action: "show" | "hide" }
  | { name: "song_start"; mode: "wait" | "rhythm" | "listen"; hands: "left" | "right" | "both" }
  | { name: "activity_complete"; activity_type: Activity["kind"] }

export function track(event: Event) {
  if (!active || !current) return
  const { name, ...params } = event
  const page = {
    page_location: location.origin + current,
    page_referrer: previous ? location.origin + previous : "",
    page_title: "Diatônica " + current,
  }
  if (name === "page_view") gtag("set", page)
  gtag("event", name, {
    send_to: measurementId,
    ...page,
    ...params,
  })
}

export function visit(screen: string, path: string) {
  if (!active || lastVisit === path + "|" + screen) return
  // The raw path is used locally only to distinguish two lessons or songs.
  lastVisit = path + "|" + screen
  previous = current
  current = screen
  track({ name: "page_view" })
}
