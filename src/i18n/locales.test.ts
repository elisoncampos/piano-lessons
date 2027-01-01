import { describe, expect, it } from "vitest"

import { barePath, localeFromPath, localizePath } from "./locales"
import { messages } from "./messages"
import { translate } from "./messages"

describe("locale paths", () => {
  it("detects /en as English and strips it for bare paths", () => {
    expect(localeFromPath("/en")).toBe("en")
    expect(localeFromPath("/en/conta")).toBe("en")
    expect(localeFromPath("/")).toBe("pt-BR")
    expect(barePath("/en")).toBe("/")
    expect(barePath("/en/aprender")).toBe("/aprender")
    expect(barePath("/aprender")).toBe("/aprender")
  })

  it("prefixes English links without double-prefixing", () => {
    expect(localizePath("/conta?cadastro", "en")).toBe("/en/conta?cadastro")
    expect(localizePath("/", "en")).toBe("/en")
    expect(localizePath("/en/conta", "en")).toBe("/en/conta")
    expect(localizePath("/conta", "pt-BR")).toBe("/conta")
  })
})

describe("message catalogs", () => {
  it("keeps pt-BR and en keys in parity with non-empty English strings", () => {
    const walk = (node: unknown, path: string[] = []): string[] => {
      if (typeof node === "string") return [path.join(".")]
      if (Array.isArray(node)) return node.flatMap((item, i) => walk(item, [...path, String(i)]))
      if (node && typeof node === "object") {
        return Object.entries(node).flatMap(([key, value]) => walk(value, [...path, key]))
      }
      return []
    }
    const ptKeys = walk(messages["pt-BR"]).sort()
    const enKeys = walk(messages.en).sort()
    expect(enKeys).toEqual(ptKeys)
    for (const key of enKeys) {
      const value = translate("en", key as never)
      expect(value.trim().length, key).toBeGreaterThan(0)
    }
  })
})
