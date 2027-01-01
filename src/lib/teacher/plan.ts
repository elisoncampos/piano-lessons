import { around, phrase, type Goal, type Course, type Skill, type Window } from "./course"
import type { Report, Trouble } from "./assessment"

export const LEVELS = ["Mão e teclas", "Só a mão", "Dedos", "Notas", "Memória"]
export const phases = [
  { title: "Aquecimento", minutes: 3 },
  { title: "Revisão", minutes: 4 },
  { title: "Técnica", minutes: 3 },
  { title: "Repertório", minutes: 5 },
  { title: "Desafio de memória", minutes: 3 },
  { title: "Reteste", minutes: 2 },
]

export type TaskKind = "review" | "fingering-review"

export interface Task extends Window {
  title: string
  level: number
  phase?: number
  offset?: number
  external?: boolean
  /** Stable marker for review flows — never compare localized titles. */
  kind?: TaskKind
  /** Part of an introductory lesson, credited only when the whole lesson is complete. */
  lesson?: boolean
  focus?: Skill
}

interface Evidence {
  score: number
  attempts: number
  independent: number
  cleanStreak: number
  due: number
}

export interface History extends Window {
  at: number
  title: string
  level: number
  assisted: boolean
  accuracy: number
  errors: number
  rhythm?: number
  trouble?: Trouble
  focus?: Skill
  seconds?: number
}

export interface Daily {
  day: string
  from: number
  completed: Partial<Record<number, History>>
  retest?: number
  seconds?: Partial<Record<number, number>>
}

export interface Profile {
  goal: Goal
  title: string
  level: number
  cursor: number
  skills: Partial<Record<Skill, Evidence>>
  history: History[]
  trouble: Trouble[]
  daily?: Daily
}

export function emptyProfile(goal: Goal, title: string): Profile {
  return { goal, title, level: 1, cursor: 0, skills: {}, history: [], trouble: [] }
}

export const dayKey = (time: number) => new Date(time).toLocaleDateString("sv-SE")
export function afterDays(time: number, days: number) {
  const date = new Date(time)
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() + days)
  return date.getTime()
}

export function nextPhase(daily: Daily | undefined) {
  return phases.findIndex((_, i) => !daily?.completed[i])
}

export function today(profile: Profile, time: number): Daily {
  const day = dayKey(time)
  if (profile.daily?.day === day) return profile.daily
  return { day, from: profile.cursor, completed: {} }
}

function updateEvidence(old: Evidence | undefined, value: number, report: Report, now: number): Evidence {
  // Assisted successes contribute, but only a clean recall can lengthen the review interval.
  const ceiling = report.assisted ? 45 + report.level * 9 : 100
  const sample = (value * ceiling) / 100
  const score = Math.round(old ? 0.6 * old.score + 0.4 * sample : sample)
  const difficult = value < 75 || !!report.errors || !!report.trouble
  const clean = !difficult && !report.assisted && value >= 85
  // Repeating a phrase immediately is useful practice, but not spaced recall.
  const keepSchedule = !!old?.cleanStreak && !difficult && (report.assisted || old.due > now)
  const cleanStreak = keepSchedule ? old.cleanStreak : clean ? (old?.cleanStreak ?? 0) + 1 : 0
  const days = difficult ? 0 : [1, 1, 3, 7, 14][Math.min(cleanStreak, 4)]
  return {
    score,
    cleanStreak,
    attempts: (old?.attempts ?? 0) + 1,
    independent: (old?.independent ?? 0) + Number(clean),
    due: keepSchedule ? old.due : afterDays(now, days),
  }
}

export function recordAttempt(
  profile: Profile,
  task: Task,
  report: Report,
  now: number,
  length: number,
  seconds = 0
): Profile {
  const { scores, trouble, issues, ...stats } = report
  const { from, to, title, phase, focus } = task
  const history: History = { at: now, from, to, title, trouble, focus, seconds, ...stats }
  const skills = { ...profile.skills }
  for (const skill of Object.keys(scores) as Skill[]) {
    skills[skill] = updateEvidence(skills[skill], scores[skill]!, report, now)
  }
  const difficult = !!trouble || !!report.errors || (report.rhythm ?? 100) < 65
  const level = task.external
    ? profile.level
    : report.accuracy < 60
      ? 1
      : difficult
        ? Math.max(1, report.level - 1)
        : report.level < task.level
          ? report.level
          : Math.min(5, report.level + 1)
  // A timing error is resolved only if the transition was actually assessed.
  const unresolved = profile.trouble.filter((t) => {
    if (t.index < from || t.index >= to) return true
    if (t.kind === "pause" || t.kind === "rush") return t.index === from || report.rhythm == null
    return false
  })
  const pending = new Map<number, Trouble>()
  for (const issue of [...issues, ...unresolved]) {
    if (!pending.has(issue.index)) pending.set(issue.index, issue)
    if (pending.size === 8) break
  }
  const updated: Profile = {
    ...profile,
    level,
    skills,
    trouble: [...pending.values()],
    history: [history, ...profile.history].slice(0, 30),
  }
  if (phase != null) {
    const plan = today(profile, now)
    const completed = { ...plan.completed, [phase]: history }
    // Practice the difficult spot again after other work, including a little context.
    updated.daily = {
      ...plan,
      completed,
      retest: trouble?.index ?? plan.retest ?? profile.trouble[0]?.index,
      seconds: { ...plan.seconds, [phase]: (plan.seconds?.[phase] ?? 0) + seconds },
    }
    if (nextPhase(updated.daily) === -1) {
      const challenge = completed[4]!
      const advance =
        !challenge.assisted && !challenge.trouble && !challenge.errors && (challenge.rhythm ?? 100) >= 70
      updated.cursor = advance && challenge.to < length ? challenge.to : advance ? 0 : plan.from
      // Successful recall only establishes independence on this phrase.
      if (updated.cursor > 0 && updated.cursor !== plan.from) updated.level = 1
    }
  }
  return updated
}

export function forSkill(course: Course, skill: Skill, profile: Profile): Window {
  if (skill === "full") return { from: 0, to: course.steps.length }
  const current = phrase(course, profile.cursor)
  if (skill === "memory" || skill === "notes") return current
  const targets = course.targets[skill] ?? []
  const weak = profile.trouble.find((t) =>
    skill === "rhythm" ? t.kind === "pause" || t.kind === "rush" : targets.includes(t.index)
  )
  if (skill === "rhythm" && !weak) return { from: current.from, to: Math.min(current.to, current.from + 6) }
  const index =
    weak?.index ?? targets.find((i) => i >= current.from && i < current.to) ?? targets[0] ?? current.from
  return around(course, index, skill === "rhythm" ? 4 : 2)
}

/** Include the lead-in to a pause and enough intervals to measure it again. */
export function reviewWindow(course: Course, issue: Trouble) {
  return {
    ...around(course, issue.index, issue.kind === "rush" || issue.kind === "pause" ? 3 : 2),
    offset: issue.offset,
  }
}

export function dailyTasks(course: Course, profile: Profile, daily: Daily, now: number): Task[] {
  const current = phrase(course, daily.from)
  const end = course.steps.length
  const { level } = profile
  const weak = profile.trouble.find((t) => t.index < end)
  const techniques = (["crossing", "hands", "chord", "rhythm"] as Skill[])
    .filter((k) => course.targets[k])
    .sort((a, b) => (profile.skills[a]?.score ?? -1) - (profile.skills[b]?.score ?? -1))
  const due = techniques.find((k) => (profile.skills[k]?.due ?? Infinity) <= now)
  const local = techniques.filter(
    (k) => k === "rhythm" || course.targets[k]?.some((i) => i >= current.from && i < current.to)
  )
  const technique = local.find((k) => k !== due) ?? local[0] ?? techniques[0] ?? "notes"
  const review = weak
    ? reviewWindow(course, weak)
    : due
      ? forSkill(course, due, profile)
      : current.from
        ? { from: Math.max(0, current.from - 5), to: current.from }
        : { from: Math.max(0, current.to - 5), to: current.to }
  const retest = daily.retest ?? weak?.index
  const windows = [
    { from: current.from, to: Math.min(current.to, current.from + 4) },
    review,
    forSkill(course, technique, profile),
    current,
    course.goal.kind === "chord" ? { from: end - 1, to: end } : current,
    retest == null ? review : around(course, retest, 3),
  ]
  return phases.map(({ title }, phase) => {
    const previous = daily.completed[phase]
    const window = previous ?? windows[phase]
    const focus = previous?.focus ?? (phase === 2 ? technique : phase === 1 && !weak ? due : undefined)
    return {
      title: phase === 3 && course.goal.kind !== "song" ? "Execução completa" : title,
      offset: phase === 1 ? weak?.offset : undefined,
      focus,
      phase,
      from: window.from,
      to: window.to,
      level: phase === 4 ? 5 : level,
    }
  })
}
