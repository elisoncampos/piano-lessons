import { hiddenTitles, hiddenWords } from "virtual:published-midi"
import { catalogKey } from "../../shared/catalog-key"

export function hiddenMusic(...values: (string | undefined)[]) {
  return values.some((value) => {
    if (!value) return false
    const name = value.replace(/\.midi?$/i, "").split(/ - | \[| \(/)[0]
    return (
      hiddenTitles.has(catalogKey(name)) ||
      value.split(/[^a-z0-9]+/i).some((word) => hiddenWords.has(catalogKey(word)))
    )
  })
}
