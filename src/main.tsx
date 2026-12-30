import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import "./index.css"
import { initialize } from "@/store/account"
import App from "./App.tsx"
import { ThemeProvider } from "@/components/theme-provider.tsx"

if (localStorage.getItem("theme") === "dark") document.documentElement.classList.add("dark")

const root = createRoot(document.getElementById("root")!)
root.render(
  <div className="grid h-svh place-items-center bg-background text-foreground" role="status">
    Abrindo a Diatônica…
  </div>
)
void initialize().then(() =>
  root.render(
    <StrictMode>
      <ThemeProvider defaultTheme="light">
        <App />
      </ThemeProvider>
    </StrictMode>
  )
)
