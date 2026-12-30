import { readFile } from "node:fs/promises"
import { catalog, midiFiles } from "../midi/catalog.ts"

// One authorized response for the entire collection, without public asset URLs.
export async function privateLibrary() {
  const files = midiFiles()
  const published = new Set(catalog(files).visible)
  return Promise.all(
    files
      .filter((file) => !published.has(file))
      .map(async (file) => ({
        path: file,
        data: await readFile("midi/" + file, "base64"),
      }))
  )
}
