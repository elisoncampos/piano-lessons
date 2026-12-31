import { Analytics } from "@/components/analytics"
import { configured } from "@/lib/analytics"
import { LoadingBar } from "@/components/layout/loading-bar"
import { lazy, Suspense, type ReactNode } from "react"
import { createBrowserRouter, useSearchParams, Navigate, RouterProvider, useParams } from "react-router"

import { AccountPage } from "@/pages/account"
import { ProgressPage } from "@/pages/progress"
import { AppShell } from "@/components/layout/app-shell"
import { ChordsPage } from "@/pages/chords"
import { FreePlayPage } from "@/pages/free-play"
import { ReadingPage } from "@/pages/reading"
import { studyLink } from "@/lib/teacher/navigation"
import { useTeacher } from "@/store/teacher"
import { LandingPage } from "@/pages/landing"
import { LearnPage } from "@/pages/learn"
import { LessonPage } from "@/pages/lessons"
import { PracticePage } from "@/pages/practice"
import { ScalesPage } from "@/pages/scales"
import { SongPage, SongsPage } from "@/pages/songs"

const StudyPlan = lazy(() => import("@/pages/teacher").then((m) => ({ default: m.TeacherPage })))
function PracticeArea({ children }: { children: ReactNode }) {
  const [query] = useSearchParams()
  return query.has("plano") ? (
    <Suspense fallback={<LoadingBar />}>
      <StudyPlan key={query.toString()} />
    </Suspense>
  ) : (
    children
  )
}
function LegacyTeacher() {
  const goal = useTeacher((s) => s.goal)
  return <Navigate to={goal ? studyLink(goal) : "/aprender"} replace />
}

function LegacyLesson() {
  const { id = "" } = useParams()
  return <Navigate to={`/licao/${id}`} replace />
}

const router = createBrowserRouter([
  {
    path: "/",
    element: <>
      {configured && <Analytics />}
      <AppShell />
    </>,
    children: [
      { index: true, element: <LandingPage /> },
      { path: "aprender", element: <LearnPage /> },
      {
        path: "nivel",
        hydrateFallbackElement: <LoadingBar />,
        lazy: async () => ({ Component: (await import("@/pages/guided-lesson")).PlacementPage }),
      },
      { path: "licao/:id", element: <LessonPage /> },
      {
        path: "musicas",
        element: (
          <PracticeArea>
            <SongsPage />
          </PracticeArea>
        ),
      },
      { path: "musicas/:id", element: <SongPage /> },
      { path: "livre", element: <FreePlayPage /> },
      {
        path: "acordes",
        element: (
          <PracticeArea>
            <ChordsPage />
          </PracticeArea>
        ),
      },
      {
        path: "escalas",
        element: (
          <PracticeArea>
            <ScalesPage />
          </PracticeArea>
        ),
      },
      { path: "progresso", element: <ProgressPage /> },
      { path: "conta", element: <AccountPage /> },
      { path: "treino", element: <PracticePage /> },
      { path: "professor", element: <LegacyTeacher /> },
      { path: "partitura", element: <ReadingPage /> },
      { path: "trilha", element: <Navigate to="/aprender" replace /> },
      { path: "trilha/:id", element: <LegacyLesson /> },
    ],
  },
])

export function App() {
  return <RouterProvider router={router} />
}

export default App
