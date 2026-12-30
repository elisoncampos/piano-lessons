import { resolve } from "node:path"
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
    { name: "tonica-api", configureServer: attach, configurePreviewServer: attach },
  ],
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
