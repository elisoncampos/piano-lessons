import { createServer } from "node:http"
import { resolve } from "node:path"
import sirv from "sirv"
import { createApi } from "./local.ts"

const origin = process.env.TONICA_ORIGIN
if (origin && (!origin.startsWith("https://") || new URL(origin).origin !== origin)) {
  throw new Error("TONICA_ORIGIN precisa ser uma origem HTTPS, sem caminho nem barra final.")
}
const api = createApi()
const assets = sirv(resolve("dist"), { single: true, etag: true, gzip: true })
const server = createServer((req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff")
  res.setHeader("Referrer-Policy", "same-origin")
  res.setHeader("Content-Security-Policy", "frame-ancestors 'none'; base-uri 'self'; object-src 'none'")
  res.setHeader("Permissions-Policy", "camera=(self), microphone=(), midi=(self)")
  api.handle(req, res, () => assets(req, res))
})
server.on("close", api.close)
server.listen(Number(process.env.PORT ?? 3000), process.env.HOST ?? "127.0.0.1", () => {
  console.log("Diatônica em " + (origin ?? "http://127.0.0.1:" + (process.env.PORT ?? 3000)))
})
