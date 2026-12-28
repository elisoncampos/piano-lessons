import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type PreviewServer, type ViteDevServer } from "vite"
import { createApi } from "./server/api.ts"

function attach(server: ViteDevServer | PreviewServer) {
  if (process.env.VITEST) return
  const api = createApi()
  server.middlewares.use(api.handle)
  server.httpServer?.once("close", api.close)
}

export default defineConfig({
  plugins: [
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
