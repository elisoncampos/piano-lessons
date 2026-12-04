import { createBrowserRouter, Navigate, RouterProvider, useParams } from "react-router"

import { AppShell } from "@/components/layout/app-shell"
import { ChordsPage } from "@/pages/chords"
import { FreePlayPage } from "@/pages/free-play"
import { LessonPage, LessonsPage } from "@/pages/lessons"
import { PracticePage } from "@/pages/practice"
import { ScalesPage } from "@/pages/scales"
import { SongPage, SongsPage } from "@/pages/songs"

function LegacyLesson() {
  const { id = "" } = useParams()
  return <Navigate to={`/licao/${id}`} replace />
}

const router = createBrowserRouter([
  {
    path: "/",
    element: <AppShell />,
    children: [
      { index: true, element: <LessonsPage /> },
      { path: "licao/:id", element: <LessonPage /> },
      { path: "musicas", element: <SongsPage /> },
      { path: "musicas/:id", element: <SongPage /> },
      { path: "livre", element: <FreePlayPage /> },
      { path: "acordes", element: <ChordsPage /> },
      { path: "escalas", element: <ScalesPage /> },
      { path: "treino", element: <PracticePage /> },
      { path: "trilha", element: <Navigate to="/" replace /> },
      { path: "trilha/:id", element: <LegacyLesson /> },
    ],
  },
])

export function App() {
  return <RouterProvider router={router} />
}

export default App
