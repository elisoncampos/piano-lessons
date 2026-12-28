import { GraduationCapIcon } from "lucide-react"
import { Link } from "react-router"
import { goalKey, type Goal } from "@/lib/teacher/course"
import { studyLink } from "@/lib/teacher/navigation"
import { useTeacher } from "@/store/teacher"

export { studyLink }

export function Coach({ goal, tip, action = true }: { goal?: Goal; tip: string; action?: boolean }) {
  const profile = useTeacher((s) => (goal ? s.profiles[goalKey(goal)] : undefined))
  const last = profile?.history[0]
  const issue = profile?.trouble[0]
  const advice = issue
    ? (issue.kind === "note"
        ? "Vamos revisar a nota do passo "
        : issue.kind === "together"
          ? "Vamos juntar as notas do passo "
          : "Vamos ajustar o ritmo no passo ") +
      (issue.index + 1) +
      "."
    : last
      ? last.assisted
        ? "Você já tocou com pistas. Tente mais uma vez de memória."
        : "Você tocou sem pistas. Vamos testar outro trecho."
      : tip
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-sm">
      <GraduationCapIcon
        className="size-5 shrink-0 text-amber-600 dark:text-amber-400"
        aria-label="Meu Professor"
      />
      <span className="min-w-36 flex-1">{advice}</span>
      {goal && action && (
        <Link
          to={studyLink(goal) + (issue ? "#trecho" : "")}
          onClick={() => useTeacher.getState().choose(goal)}
          className="font-medium underline underline-offset-4"
        >
          {issue ? "Revisar trecho" : "Praticar por etapas"}
        </Link>
      )}
    </div>
  )
}
