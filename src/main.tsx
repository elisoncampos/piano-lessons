import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import "./index.css"
import { initialize } from "@/store/account"
import App from "./App.tsx"
import { ThemeProvider } from "@/components/theme-provider.tsx"

const root = createRoot(document.getElementById("root")!)
root.render(
  <div className="grid h-svh place-items-center bg-zinc-950 text-zinc-200" role="status">
    Abrindo a Diatônica…
  </div>
)
void initialize().then(() =>
  root.render(
    <StrictMode>
      <ThemeProvider defaultTheme="dark">
        <App />
      </ThemeProvider>
    </StrictMode>
  )
)
