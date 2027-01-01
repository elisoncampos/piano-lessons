import { useEffect, useState } from "react"
import { useLocation } from "react-router"
import { barePath } from "@/i18n"
import { configured, savedChoice, screenPath, setAnalytics, visit } from "@/lib/analytics"
import { useAccount } from "@/store/account"

const edit = "diatonica:privacy"

export function PrivacyButton() {
  if (!configured) return null
  return (
    <button type="button" className="text-sm underline-offset-4 hover:underline" onClick={() => window.dispatchEvent(new Event(edit))}>
      Privacidade
    </button>
  )
}

export function Analytics() {
  const { pathname, search } = useLocation()
  const { checkingSession, user, status } = useAccount()
  const [choice, setChoice] = useState(savedChoice)
  const [open, setOpen] = useState(!choice)
  const signedIn = !!user && status !== "expired"
  const path = pathname.replace(/\/+$/, "") || "/"
  const bare = barePath(path)
  const screen = screenPath(path, search, signedIn)
  const ready = !checkingSession && (signedIn ? bare !== "/" : bare === "/" || bare === "/conta")

  useEffect(() => {
    const show = () => setOpen(true)
    const sync = (e: StorageEvent) => {
      if (e.storageArea !== localStorage) return
      const saved = savedChoice()
      setChoice(saved)
      setOpen(!saved)
    }
    window.addEventListener(edit, show)
    window.addEventListener("storage", sync)
    return () => {
      window.removeEventListener(edit, show)
      window.removeEventListener("storage", sync)
    }
  }, [])

  useEffect(() => {
    setAnalytics(choice ?? "no", false)
    if (ready && screen) visit(screen, path)
  }, [choice, path, ready, screen])

  if (!open || !ready || !screen) return null
  function choose(next: "yes" | "no") {
    setAnalytics(next)
    setChoice(next)
    setOpen(false)
  }
  return (
    <aside aria-label="Preferências de privacidade" className="fixed inset-x-3 bottom-3 z-[90] max-w-sm rounded-2xl border bg-background p-5 text-left text-sm text-foreground shadow-xl sm:left-6 sm:bottom-6">
      <strong>Estatísticas de uso</strong>
      <p className="mt-2 leading-relaxed text-muted-foreground">
        Podemos usar cookies do Google Analytics para entender quais aulas e recursos são usados? Você pode mudar sua escolha em Privacidade.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" className="h-11 rounded-full border font-medium" onClick={() => choose("no")}>Recusar</button>
        <button type="button" className="h-11 rounded-full bg-[#ffb400] font-medium text-black" onClick={() => choose("yes")}>Aceitar</button>
      </div>
    </aside>
  )
}
