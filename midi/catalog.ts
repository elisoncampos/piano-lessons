import { globSync } from "node:fs"
import type { Plugin } from "vite"
import { catalogKey } from "../shared/catalog-key.ts"

type Rule = { published: boolean; keywords?: string[] }

// Keys are collection names or individual paths relative to midi/.
const publication: Record<string, Rule> = {
  "Zelda - Ocarina of Time": {
    published: false,
    keywords: ["zelda", "ocarina", "saria", "hyrule"],
  },
}

export function midiFiles() {
  return globSync("midi/*/*.{mid,midi}").map(path => path.slice(5).replaceAll("\\", "/"))
}

export function catalog(files: string[], rules = publication) {
  const hidden = Object.entries(rules).filter(([, rule]) => !rule.published)
  const keywords = hidden.flatMap(([, rule]) => rule.keywords ?? [])
  const titles = new Set<number>()
  const visible = files.filter((file) => {
    if (
      !hidden.some(([key]) => file === key || file.startsWith(key + "/")) &&
      !keywords.some((word) => file.toLowerCase().includes(word))
    )
      return true
    const name = file
      .split("/")
      .pop()!
      .replace(/\.midi?$/i, "")
    titles.add(catalogKey(name.split(/ - | \[| \(/)[0]))
    return false
  })
  return { visible, titles: [...titles], words: keywords.map(catalogKey) }
}

/** Resolve publication before Vite imports URLs, including small files it would inline. */
export function midiCatalog(): Plugin {
  return {
    name: "published-midi",
    resolveId(id) {
      if (id === "virtual:published-midi") return "\0" + id
    },
    load(id) {
      if (id !== "\0virtual:published-midi") return
      const files = midiFiles()
      const { visible, titles, words } = catalog(files)
      const paths = visible.map((file) => "/midi/" + file)
      return [
        ...paths.map((path, i) => `import url${i} from ${JSON.stringify(path + "?url")}`),
        `export const files = {${paths.map((path, i) => JSON.stringify(path) + ":url" + i).join(",")}}`,
        `export const hiddenTitles = new Set(${JSON.stringify(titles)})`,
        `export const hiddenWords = new Set(${JSON.stringify(words)})`,
      ].join("\n")
    },
  }
}
