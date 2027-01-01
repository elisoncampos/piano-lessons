import { createReadStream, existsSync, statSync } from "node:fs"
import { createServer } from "node:http"
import { extname, join, resolve } from "node:path"
import sirv from "sirv"
import { createApi } from "./local.ts"

const origin = process.env.TONICA_ORIGIN
if (origin && (!origin.startsWith("https://") || new URL(origin).origin !== origin)) {
  throw new Error("TONICA_ORIGIN precisa ser uma origem HTTPS, sem caminho nem barra final.")
}
const dist = resolve("dist")
const enPage = join(dist, "en.html")
const api = createApi()
const assets = sirv(dist, { single: false, etag: true, gzip: true })

function sendFile(res: import("node:http").ServerResponse, file: string, type: string) {
  const { size } = statSync(file)
  res.writeHead(200, {
    "Content-Type": type,
    "Content-Length": size,
    "Cache-Control": "no-cache",
  })
  createReadStream(file).pipe(res)
}

const server = createServer((req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff")
  res.setHeader("Referrer-Policy", "same-origin")
  res.setHeader("Content-Security-Policy", "frame-ancestors 'none'; base-uri 'self'; object-src 'none'")
  res.setHeader("Permissions-Policy", "camera=(self), microphone=(), midi=(self)")
  api.handle(req, res, () => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1")
    const path = url.pathname
    const looksLikeAsset = Boolean(extname(path)) && existsSync(join(dist, path))
    if (!looksLikeAsset && (path === "/en" || path.startsWith("/en/")) && existsSync(enPage)) {
      return sendFile(res, enPage, "text/html; charset=utf-8")
    }
    if (!looksLikeAsset && path !== "/" && !extname(path)) {
      const index = join(dist, "index.html")
      if (existsSync(index)) return sendFile(res, index, "text/html; charset=utf-8")
    }
    assets(req, res)
  })
})
server.on("close", api.close)
server.listen(Number(process.env.PORT ?? 3000), process.env.HOST ?? "127.0.0.1", () => {
  console.log("Diatônica em " + (origin ?? "http://127.0.0.1:" + (process.env.PORT ?? 3000)))
})
