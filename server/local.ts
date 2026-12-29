import { mkdirSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { createClient } from "@libsql/client"
import { accountApi } from "./api.ts"

export function createApi(
  file = process.env.TONICA_DB ?? ".data/tonica.sqlite",
  origin = process.env.TONICA_ORIGIN
) {
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  const db = createClient({ url: "file:" + file })
  const schema = readFileSync(join(import.meta.dirname, "tables.sql"), "utf8")
  const ready = db.executeMultiple(
    "PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; " + schema
  )
  return accountApi(db, { origin, ready })
}
