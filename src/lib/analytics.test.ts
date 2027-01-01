import { afterEach, describe, expect, it, vi } from "vitest"

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe("Analytics da Diatônica", () => {
  it("não expõe parâmetros, códigos, nomes de arquivos ou caminhos desconhecidos", async () => {
    const { screenPath } = await import("./analytics")
    expect(screenPath("/musicas/privado.mid", "?email=teste", true)).toBe("/musicas/player")
    expect(screenPath("/licao/privado", "?from=teste", true)).toBe("/licao/aula")
    expect(screenPath("/conta", "?recuperar&code=teste", false)).toBe("/recuperar")
    expect(screenPath("/conta", "?cadastro", false)).toBe("/cadastro")
    expect(screenPath("/conta", "", true)).toBe("/conta")
    expect(screenPath("/en", "", false)).toBe("/")
    expect(screenPath("/en/conta", "?cadastro", false)).toBe("/cadastro")
    expect(screenPath("/en/aprender", "", true)).toBe("/aprender")
    expect(screenPath("/desconhecido", "", true)).toBeNull()
  })

  it("aguarda aceite, deduplica visitas e para de medir quando o consentimento é retirado", async () => {
    vi.stubEnv("VITE_GTM_ID", "GTM-TEST123")
    vi.stubEnv("VITE_TONICA_STATIC", "0")
    const append = vi.fn()
    vi.stubGlobal("document", { createElement: () => ({}), head: { append } })
    vi.stubGlobal("location", { origin: "https://example.test" })
    const dataLayer: { 0?: string; 1?: string }[] = []
    vi.stubGlobal("window", { dataLayer })
    const { setAnalytics, visit, track } = await import("./analytics")
    setAnalytics("no", false)
    visit("/", "/")
    expect(dataLayer).toHaveLength(0)
    expect(append).not.toHaveBeenCalled()
    setAnalytics("yes", false)
    setAnalytics("yes", false)
    visit("/musicas/player", "/musicas/privado")
    visit("/musicas/player", "/musicas/privado")
    visit("/musicas/player", "/musicas/outro")
    track({ name: "sheet_toggle", action: "show" })
    setAnalytics("no", false)
    track({ name: "sign_up", method: "email" })
    visit("/", "/")
    expect(dataLayer.filter((d) => d[0] === "event").map((d) => d[1])).toEqual(["page_view", "page_view", "sheet_toggle"])
    expect(JSON.stringify(dataLayer)).not.toContain("privado")
    expect(append).toHaveBeenCalledTimes(1)
  })
})
