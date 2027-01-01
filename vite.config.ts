import { resolve } from "node:path"
import type { IncomingMessage, ServerResponse } from "node:http"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type PreviewServer, type ViteDevServer } from "vite"
import { midiCatalog } from "./midi/catalog.ts"
import { createApi } from "./server/local.ts"

function attach(server: ViteDevServer | PreviewServer) {
  if (process.env.VITEST) return
  const api = createApi()
  server.middlewares.use(api.handle)
  server.httpServer?.once("close", api.close)
}

/** Serve `en.html` for `/en` and `/en/*` so crawlers see English meta tags. */
function englishHtml() {
  return {
    name: "diatonica-en-html",
    configureServer(server: ViteDevServer) {
      server.middlewares.use((req: IncomingMessage, _res: ServerResponse, next: () => void) => {
        const url = req.url ?? ""
        if (url === "/en" || url.startsWith("/en?") || url.startsWith("/en/") || url.startsWith("/en#")) {
          if (!url.startsWith("/en.html") && !url.includes(".")) {
            req.url = "/en.html"
          } else if (url === "/en" || url.startsWith("/en?") || url.startsWith("/en#")) {
            req.url = "/en.html" + url.slice(3)
          } else if (/^\/en\/(?!assets\/)/.test(url) && !/\.\w+(\?|$)/.test(url)) {
            req.url = "/en.html"
          }
        }
        next()
      })
    },
    configurePreviewServer(server: PreviewServer) {
      server.middlewares.use((req: IncomingMessage, _res: ServerResponse, next: () => void) => {
        const url = req.url ?? ""
        if (url === "/en" || url.startsWith("/en/") || url.startsWith("/en?")) {
          if (!/\.\w+(\?|$)/.test(url.split("?")[0] ?? "")) req.url = "/en.html"
        }
        next()
      })
    },
  }
}

// Never include database credentials in client code. Previews remain guest-only.
const cloudAccounts =
  process.env.VERCEL_ENV === "production" &&
  process.env.TURSO_DATABASE_URL &&
  process.env.TURSO_AUTH_TOKEN &&
  process.env.TONICA_ORIGIN

export default defineConfig({
  define:
    process.env.VERCEL_ENV && !cloudAccounts
      ? { "import.meta.env.VITE_TONICA_STATIC": JSON.stringify("1") }
      : {},
  plugins: [
    midiCatalog(),
    react(),
    tailwindcss(),
    englishHtml(),
    { name: "tonica-api", configureServer: attach, configurePreviewServer: attach },
  ],
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, "index.html"),
        en: resolve(import.meta.dirname, "en.html"),
      },
    },
  },
  server: {
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/.data/**",
        "**/*.sqlite*",
        "**/*.db*",
        ...(process.env.TONICA_DB ? [resolve(process.env.TONICA_DB) + "*"] : []),
      ],
    },
  },
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
})
