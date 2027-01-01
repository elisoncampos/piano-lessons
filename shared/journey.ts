/** Stable activity kinds. Display labels live in the i18n catalogs. */
export const categories = {
  lesson: "lesson",
  song: "song",
  scale: "scale",
  chord: "chord",
  quiz: "quiz",
} as const
export type Kind = keyof typeof categories
export type BadgeId =
  | "firstNote"
  | "dedicated"
  | "groove"
  | "memory"
  | "technique"
  | "harmony"
  | "repertoire"
  | "virtuoso"
export type Activity = {
  kind: Kind
  title: string
  at: number
  accuracy?: number
  assisted?: boolean
  lesson?: string
  seconds?: number
}

export const dailyGoals = [15, 30, 60] as const
export const levelSize = 150
const base = { lesson: 20, song: 10, scale: 6, chord: 3, quiz: 3 }

export function emptyDay() {
  return { lesson: 0, song: 0, scale: 0, chord: 0, quiz: 0, assessed: 0, accuracy: 0, perfect: 0, seconds: 0 }
}
export type Day = ReturnType<typeof emptyDay>
export type Journal = {
  days: Record<string, Day>
  recent: Activity[]
  credited: string[]
}
export const newJournal = (): Journal => ({ days: {}, recent: [], credited: [] })

export const kinds = Object.keys(categories) as Kind[]
export function points(day: Day) {
  return kinds.reduce((total, k) => total + day[k] * base[k], 0) + day.perfect * 5
}
export function localDate(time: number) {
  const d = new Date(time)
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-")
}
export function shiftDay(day: string, offset: number) {
  const date = new Date(day + "T12:00:00Z")
  date.setUTCDate(date.getUTCDate() + offset)
  return date.toISOString().slice(0, 10)
}

export function addActivity(journal: Journal, event: Activity): Journal {
  if (event.lesson && journal.credited.includes(event.lesson)) return journal
  const key = localDate(event.at)
  const day = { ...(journal.days[key] ?? emptyDay()) }
  day[event.kind]++
  if (event.accuracy != null) {
    day.assessed++
    day.accuracy += event.accuracy
    if (event.accuracy === 100 && !event.assisted) day.perfect++
  }
  day.seconds += Math.round(event.seconds ?? 0)
  return {
    days: { ...journal.days, [key]: day },
    credited: event.lesson ? [...journal.credited, event.lesson] : journal.credited,
    recent: [{ ...event, title: event.title.slice(0, 240) }, ...journal.recent].slice(0, 40),
  }
}

export function summarize(journal: Journal, today: string) {
  const days = Object.keys(journal.days).sort()
  const total = emptyDay()
  let last = "",
    streak = 0,
    best = 0
  for (const date of days) {
    const day = journal.days[date]
    for (const k of Object.keys(total) as (keyof Day)[]) total[k] += day[k]
    streak = last && shiftDay(last, 1) === date ? streak + 1 : 1
    best = Math.max(streak, best)
    last = date
  }
  if (last !== today && last !== shiftDay(today, -1)) streak = 0
  const xp = points(total)
  const count = kinds.reduce((n, k) => n + total[k], 0)
  const badges = [
    { id: "firstNote" as const, value: count, target: 1 },
    { id: "dedicated" as const, value: total.lesson, target: 5 },
    { id: "groove" as const, value: best, target: 3 },
    { id: "memory" as const, value: total.perfect, target: 1 },
    { id: "technique" as const, value: total.scale, target: 10 },
    { id: "harmony" as const, value: total.chord, target: 25 },
    { id: "repertoire" as const, value: total.song, target: 10 },
    { id: "virtuoso" as const, value: xp, target: 1000 },
  ].map((b) => ({ ...b, earned: b.value >= b.target }))
  return {
    today: journal.days[today] ?? emptyDay(),
    xp,
    level: 1 + Math.floor(xp / levelSize),
    total,
    streak,
    best,
    count,
    badges,
    days: days.length,
  }
}
