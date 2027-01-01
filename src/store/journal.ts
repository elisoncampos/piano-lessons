import { track } from "@/lib/analytics"
import { getMessages } from "@/i18n/messages"
import { runtimeLocale } from "@/i18n/runtime"
import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"
import { toast } from "sonner"
import { addActivity, localDate, newJournal, points, summarize, type Activity } from "../../shared/journey"
import { guestStorage } from "./guest"

export const useJournal = create(
  persist(() => ({ journal: newJournal(), target: 30 }), {
    name: "tonica-journal",
    storage: createJSONStorage(() => guestStorage),
  })
)

export function completed(event: Omit<Activity, "at"> & { at?: number }) {
  const { journal, target } = useJournal.getState()
  const at = event.at ?? Date.now()
  const next = addActivity(journal, { ...event, at })
  if (next === journal) return
  const date = localDate(at)
  const before = summarize(journal, date)
  const after = summarize(next, date)
  useJournal.setState({ journal: next })
  track({ name: "activity_complete", activity_type: event.kind })
  if (after.level > before.level) track({ name: "level_up" })
  if (points(before.today) < target && points(after.today) >= target) track({ name: "daily_goal_reached" })
  const badge = after.badges.find((b, i) => b.earned && !before.badges[i].earned)
  const m = getMessages(runtimeLocale()).progress
  const news = [
    after.level > before.level && m.levelUp.replace("{level}", String(after.level)),
    points(before.today) < target && points(after.today) >= target && m.dailyGoalHit,
    badge && m.badgeToast.replace("{title}", m.badges[badge.id].title),
  ].filter(Boolean)
  if (news.length)
    toast.success(news.join(" · "), { description: "+" + (after.xp - before.xp) + " XP", duration: 3000 })
}
