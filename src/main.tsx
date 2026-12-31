import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import "./index.css"
import { initialize } from "@/store/account"
import App from "./App.tsx"
import { ThemeProvider } from "@/components/theme-provider.tsx"

if (localStorage.getItem("theme") === "dark") document.documentElement.classList.add("dark")

void initialize()
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider defaultTheme="light">
      <App />
    </ThemeProvider>
  </StrictMode>
)
