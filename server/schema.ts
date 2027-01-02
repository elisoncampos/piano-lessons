import { z } from "zod"
import { dailyGoals } from "../shared/journey.ts"

const key = z
  .string()
  .min(1)
  .max(512)
  .refine((k) => !Object.hasOwn(Object.prototype, k))
const title = z.string().max(1024)
const count = z.int().nonnegative()
const pct = z.number().min(0).max(100)
const time = count.max(8640000000000000)
const date = z.iso.date()
const dict = <T extends z.ZodType>(value: T) => z.record(key, value)
const hand = z.enum(["left", "right"])
const hands = z.enum(["left", "right", "both"])
const root = count.max(11)
const goal = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("song"), id: key, hands }),
  z.object({ kind: z.literal("chord"), hands: hand, root, type: key, inversion: count.max(12) }),
  z.object({ kind: z.literal("scale"), hands: hand, root, type: key }),
])
const skill = z.enum(["notes", "rhythm", "crossing", "chord", "hands", "memory", "full"])
const trouble = z.object({
  index: count,
  offset: z.number().optional(),
  kind: z.enum(["note", "pause", "together", "rush"]),
  ms: z.number().optional(),
  expected: z.number().optional(),
  wrong: z.number().optional(),
  misses: count,
})
const level = count.min(1).max(5)
const history = z.object({
  at: time,
  from: count,
  to: count,
  title,
  level,
  assisted: z.boolean(),
  accuracy: pct,
  errors: count,
  rhythm: pct.optional(),
  trouble: trouble.optional(),
  focus: skill.optional(),
  seconds: z.number().nonnegative().optional(),
})
const profile = z.object({
  goal,
  title,
  level,
  cursor: count,
  skills: z.partialRecord(
    skill,
    z.object({ score: pct, attempts: count, independent: count, cleanStreak: count, due: time })
  ),
  history: z.array(history).max(30),
  trouble: z.array(trouble).max(8),
  daily: z
    .object({
      day: date,
      from: count,
      completed: dict(history.optional()),
      retest: count.optional(),
      seconds: dict(z.number().optional()).optional(),
    })
    .optional(),
})
const activity = z.object({
  kind: z.enum(["lesson", "song", "scale", "chord", "quiz"]),
  title,
  at: time,
  accuracy: pct.optional(),
  assisted: z.boolean().optional(),
  lesson: key.optional(),
  seconds: z.number().nonnegative().optional(),
})
const day = z
  .object({
    lesson: count,
    song: count,
    scale: count,
    chord: count,
    quiz: count,
    assessed: count,
    accuracy: z.number().nonnegative(),
    perfect: count,
    seconds: count,
  })
  .refine(
    (d) =>
      d.perfect <= d.assessed &&
      d.accuracy <= 100 * d.assessed &&
      d.assessed <= d.song + d.scale + d.chord + d.quiz
  )
export const snapshot = z.object({
  progress: z.object({
    positions: dict(z.object({ step: count, at: time, guided: z.boolean().optional() })).default({}),
    entry: key.optional(),
    lessonsDone: dict(time),
    bestStreak: dict(count),
    scaleSteps: dict(dict(time)),
  }),
  teacher: z.object({ goal: goal.nullable(), profiles: dict(profile) }),
  songs: z.object({
    best: dict(count),
    lastSong: key.nullable(),
    scores: dict(
      z.object({
        score: count,
        grade: z.enum(["D", "C", "B", "A", "S", "SS"]),
        accuracy: z.number(),
        maxCombo: count,
        at: time,
      })
    ),
    practice: dict(
      z.object({
        mode: z.enum(["listen", "rhythm", "wait"]).optional(),
        hands: hands.optional(),
        speed: z.number().positive().max(5).optional(),
        metronome: z.boolean().optional(),
      })
    ),
  }),
  journal: z.object({ days: z.record(date, day), credited: z.array(key), recent: z.array(activity).max(40) }),
  // Optional client preference stored inside the JSON blob — never a Turso column.
  prefs: z
    .object({
      locale: z.enum(["pt-BR", "en"]).optional(),
    })
    .optional(),
})
export type Snapshot = z.infer<typeof snapshot>
const identity = z.object({ id: z.uuid() })
const email = z.string().trim().toLowerCase().max(254).pipe(z.email())
const password = z.string().min(10).max(128)
export const login = z.object({ email, password })
export const profileUpdate = identity.extend({
  name: z.string().trim().min(1).max(50),
  target: z.literal(dailyGoals),
})
export const register = login.extend({ ...profileUpdate.omit({ id: true }).shape, data: snapshot.optional() })
export const recover = login.extend({ code: z.string().trim().length(32) })
export const changePassword = identity.extend({ password, current: password })
export const deletion = identity.extend({ password })
export const progress = identity.extend({ revision: count, data: snapshot, mutation: z.uuid() })
export const logout = identity
export type User = { admin?: boolean; id: string; name: string; email: string; target: number }
export type Session = {
  user: User
  revision: number
  data: Snapshot | null
  mutation: string | null
  code?: string
  /** Stateless JWT also delivered via HttpOnly cookie; useful for Bearer API clients. */
  token?: string
}
