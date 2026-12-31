import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import "./index.css"
import { initialize } from "@/store/account"
import App from "./App.tsx"
import { ThemeProvider } from "@/components/theme-provider.tsx"

void initialize()
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider defaultTheme="dark">
      <App />
    </ThemeProvider>
  </StrictMode>
)
