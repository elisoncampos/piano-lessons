import { GraduationCapIcon, Music2Icon } from "lucide-react"
import { Link } from "react-router"
export function TeacherHeader() {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="flex items-center gap-3 text-2xl font-semibold tracking-tight sm:text-3xl">
        <span className="grid size-10 place-items-center rounded-xl bg-amber-400 text-amber-950">
          <GraduationCapIcon className="size-6" />
        </span>
        Meu Professor
      </h1>
      <Link
        to="/partitura"
        className="flex items-center gap-2 rounded-xl border bg-card px-4 py-2.5 text-sm font-medium hover:bg-muted"
      >
        <Music2Icon className="size-4 text-amber-600 dark:text-amber-400" />
        Aprender a ler partitura
      </Link>
    </header>
  )
}
