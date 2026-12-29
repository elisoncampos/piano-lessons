import type { IncomingMessage, ServerResponse } from "node:http"
import { createClient } from "@libsql/client/web"
import { accountApi } from "../server/api.ts"

let accounts: ReturnType<typeof accountApi> | undefined

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const {
    TURSO_DATABASE_URL: url,
    TURSO_AUTH_TOKEN: authToken,
    TONICA_ORIGIN: origin,
    VERCEL_ENV,
  } = process.env
  res.setHeader("Cache-Control", "no-store")
  res.setHeader("Content-Type", "application/json; charset=utf-8")
  if (VERCEL_ENV !== "production" || !url || !authToken || !origin?.startsWith("https://")) {
    res.statusCode = 503
    res.end(JSON.stringify({ error: "Contas indisponíveis neste ambiente." }))
    return
  }
  if (req.headers.host !== new URL(origin).host) {
    res.statusCode = 403
    res.end(JSON.stringify({ error: "Abra o endereço oficial da Diatônica." }))
    return
  }
  accounts ??= accountApi(createClient({ url, authToken }), { origin, vercel: true })
  await accounts.handle(req, res, () => {
    res.statusCode = 404
    res.end(JSON.stringify({ error: "Rota inexistente." }))
  })
}
