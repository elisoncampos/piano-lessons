import { track } from "@/lib/analytics"
import { isLocale, localeFromPath, localizePath, persistLocale, type Locale } from "@/i18n/locales"
import { toast } from "sonner"
import { create } from "zustand"
import { LESSON_BY_ID } from "@/content/lessons"
import { addActivity, newJournal, type Activity } from "../../shared/journey"
import type { Session, Snapshot, User } from "../../server/schema"
import { setGuestMode } from "./guest"
import { useLocalePrefs } from "./locale-prefs"
import { useProgress } from "./progress"
import { useTeacher } from "./teacher"
import { useSongs } from "./songs"
import { useJournal } from "./journal"

export const staticSite = import.meta.env.VITE_TONICA_STATIC === "1"

type Status = "guest" | "synced" | "saving" | "offline" | "conflict" | "expired"
interface State {
  checkingSession: boolean
  sessionError?: string
  user: User | null
  status: Status
  message: string
  code?: string
}
export const useAccount = create<State>(() => ({ checkingSession: !staticSite, user: null, status: "guest", message: "" }))
export function useAdmin() {
  return useAccount(s => s.user?.admin === true && s.status !== "expired")
}
// Only a hint for the public homepage. Access always depends on the server session.
const sessionHint = "diatonica-returning"
export const returning = !staticSite && read<number>(sessionHint) === 1

function rememberSession(active: boolean) {
  try {
    if (active) localStorage.setItem(sessionHint, "1")
    else localStorage.removeItem(sessionHint)
  } catch {
    // Storage is optional for the startup animation.
  }
}

const update = useAccount.setState
const state = useAccount.getState
class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
async function request<T>(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
  headers: Record<string, string> = {}
): Promise<T> {
  const locale = localeFromPath(location.pathname)
  const response = await fetch("/api/" + path, {
    method,
    headers: {
      "Accept-Language": locale === "en" ? "en" : "pt-BR",
      ...headers,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(path === "session" ? 5000 : 15000),
  }).catch((error) => {
    const en = locale === "en"
    if (error?.name === "TimeoutError")
      throw new ApiError(408, en ? "The server took too long to respond." : "O servidor demorou para responder.")
    throw new ApiError(
      0,
      en ? "Couldn’t reach the accounts server." : "Não foi possível acessar o servidor de contas."
    )
  })
  const invalidResponse = () =>
    new ApiError(
      response.ok ? 502 : response.status,
      locale === "en" ? "The accounts server is unavailable." : "O servidor de contas está indisponível."
    )
  if (!response.headers.get("content-type")?.includes("application/json")) throw invalidResponse()
  const data = await response.json().catch(() => {
    throw invalidResponse()
  })
  if (!response.ok) throw new ApiError(response.status, data.error)
  return data
}

export function snapshot(): Snapshot {
  const { lessonsDone, bestStreak, scaleSteps, positions, entry } = useProgress.getState()
  const { goal, profiles } = useTeacher.getState()
  const { best, lastSong, scores, practice } = useSongs.getState()
  const locale = useLocalePrefs.getState().locale ?? localeFromPath(location.pathname)
  return {
    progress: { lessonsDone, bestStreak, scaleSteps, positions, entry },
    teacher: { goal, profiles },
    songs: { best, lastSong, scores, practice },
    journal: useJournal.getState().journal,
    prefs: { locale },
  }
}

function applyLocalePreference(locale: Locale | null | undefined) {
  if (!isLocale(locale)) return
  useLocalePrefs.getState().setLocale(locale)
  persistLocale(locale)
}

function seedGuest() {
  if (localStorage.getItem("tonica-journal")) return
  const { progress, teacher } = snapshot()
  const events: Activity[] = Object.entries(progress.lessonsDone).map(([id, at]) => ({
    kind: "lesson",
    title: LESSON_BY_ID[id]?.title ?? id,
    lesson: id,
    at,
  }))
  for (const { history, title, goal } of Object.values(teacher.profiles)) {
    for (const { at, accuracy, seconds, assisted } of history)
      events.push({ kind: goal.kind, title, at, accuracy, seconds, assisted })
  }
  const journal = events.sort((a, b) => a.at - b.at).reduce(addActivity, newJournal())
  useJournal.setState({ journal })
}
export function hasGuestData() {
  const { progress, teacher, songs, journal } = snapshot()
  return !!(
    journal.recent.length ||
    progress.entry ||
    Object.keys(progress.positions).length ||
    teacher.goal ||
    Object.keys(progress.scaleSteps).length ||
    Object.keys(progress.bestStreak).length ||
    Object.keys(songs.scores).length ||
    useSongs.getState().songs.length
  )
}

// The next edit can arrive while the previous request is in flight. Keep its
// mutation ID so a refresh can distinguish our own write from another device.
type Pending = { id: string; revision: number; mutation: string; previous?: string; data: Snapshot }
const pendingKey = (id: string) => "tonica-pending-" + id
const midiKey = (id: string) => "tonica-midi-" + id
let revision = 0
let applying = false
let pending: Pending | undefined
let sending: Pending | undefined
let timer: number | undefined
const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("tonica-session") : null

function read<T>(key: string): T | undefined {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? undefined
  } catch {
    return undefined
  }
}
function saveMidi(id: string) {
  const { songs, lessonSongs } = useSongs.getState()
  try {
    localStorage.setItem(midiKey(id), JSON.stringify({ songs, lessonSongs }))
  } catch {
    toast.error("Sem espaço para guardar os arquivos MIDI neste dispositivo.")
  }
}
function remember(item: Pending) {
  pending = item
  try {
    localStorage.setItem(pendingKey(item.id), JSON.stringify(item))
  } catch {
    update({ message: "Sem espaço local. Mantenha esta aba aberta até sincronizar." })
  }
}
function forget(item: Pending) {
  if (read<Pending>(pendingKey(item.id))?.mutation === item.mutation)
    localStorage.removeItem(pendingKey(item.id))
}
function apply(session: Session, restore: boolean) {
  const { user, revision: rev, mutation } = session
  const saved = restore ? read<Pending>(pendingKey(user.id)) : undefined
  revision = rev
  pending = undefined
  if (saved && saved.id === user.id) {
    if (saved.mutation === mutation) forget(saved)
    else {
      if (saved.previous && saved.previous === mutation) saved.revision = rev
      pending = saved
    }
  }
  const data = pending?.data ?? session.data
  const midi = read<Pick<ReturnType<typeof useSongs.getState>, "songs" | "lessonSongs">>(midiKey(user.id))
  applying = true
  setGuestMode(false)
  try {
    useProgress.setState({ ...useProgress.getInitialState(), ...data?.progress }, true)
    useTeacher.setState({ ...useTeacher.getInitialState(), ...data?.teacher }, true)
    useSongs.setState({ ...useSongs.getInitialState(), ...data?.songs, ...midi }, true)
    useJournal.setState({ journal: data?.journal ?? newJournal(), target: user.target })
    applyLocalePreference(data?.prefs?.locale)
    rememberSession(true)
    update({ user, status: pending ? "saving" : "synced", message: "", code: session.code ?? state().code })
  } finally {
    applying = false
  }
  if (pending) void sync()
}
function changed() {
  const { user, status } = state()
  if (!user || applying) return
  remember({
    id: user.id,
    revision,
    mutation: crypto.randomUUID(),
    previous: sending?.mutation,
    data: snapshot(),
  })
  if (status === "conflict" || status === "expired") return
  update({ status: "saving" })
  window.clearTimeout(timer)
  timer = window.setTimeout(sync, 350)
}
function failed(error: unknown) {
  const status = error instanceof ApiError ? error.status : 0
  update({
    status: status === 409 ? "conflict" : status === 401 ? "expired" : "offline",
    message: error instanceof Error ? error.message : "Falha ao sincronizar.",
  })
}
export async function sync(): Promise<void> {
  const item = pending
  if (!item && state().status === "offline") return refresh()
  if (!item || sending || state().status === "conflict" || state().status === "expired") return
  sending = item
  update({ status: "saving" })
  try {
    const result = await request<{ revision: number }>("progress", item, "PUT")
    revision = result.revision
    forget(item)
    if (pending === item) {
      pending = undefined
      update({ status: "synced", message: "" })
    } else if (pending) remember({ ...pending, revision })
  } catch (error) {
    failed(error)
  } finally {
    sending = undefined
  }
  if (pending && state().status === "saving") void sync()
}
async function refresh(): Promise<void> {
  const { user, status } = state()
  if (!user || document.hidden || sending || status === "conflict" || status === "expired") return
  if (pending) return sync()
  const before = revision
  try {
    const session = await request<Session & { unchanged?: boolean }>("session", undefined, "GET", {
      "If-None-Match": '"' + user.id + "-" + before + '"',
    })
    if (pending || before !== revision || state().user?.id !== user.id) return
    if (session.user?.id !== user.id) return location.reload()
    if (session.unchanged) {
      update({ user: session.user, status: "synced", message: "" })
      if (useJournal.getState().target !== session.user.target) {
        useJournal.setState({ target: session.user.target })
      }
    } else apply(session, false)
  } catch (error) {
    failed(error)
  }
}

async function readSession() {
  const session = await request<Session | { user: null }>("session")
  if (!session || typeof session !== "object" || !("user" in session)) {
    throw new ApiError(502, "Resposta de sessão inválida.")
  }
  return session
}

// Only retry the initial read. Never replay a login, registration or progress write.
export async function checkSession() {
  if (staticSite || state().user) return
  update({ checkingSession: true, sessionError: undefined })
  try {
    const session = await readSession().catch(async (error) => {
      if (!(error instanceof ApiError) || (error.status !== 0 && error.status !== 408 && error.status < 500))
        throw error
      if (!navigator.onLine) throw error
      await new Promise((resolve) => setTimeout(resolve, 350))
      return readSession()
    })
    if (session.user) apply(session, true)
    else rememberSession(false)
  } catch (error) {
    const status = error instanceof ApiError ? error.status : undefined
    let sessionError = "Não foi possível recuperar sua sessão. Você pode entrar novamente."
    if (status === 403) sessionError = "A sessão só pode ser consultada no endereço oficial da Diatônica."
    else if (status === 408) sessionError = "A consulta da sessão demorou demais."
    else if (status && status >= 500) sessionError = "O serviço de contas está temporariamente indisponível."
    else if (!navigator.onLine) sessionError = "Você está offline. Reconecte-se para acessar sua conta."
    update({ sessionError })
  } finally {
    update({ checkingSession: false })
  }
}

export async function initialize() {
  try {
    seedGuest()
  } catch {
    update({ message: "O navegador não conseguiu salvar o progresso local." })
  }
  // Static previews have no account endpoints and cannot open lessons.
  if (staticSite) return
  await checkSession()
  useProgress.subscribe(changed)
  useTeacher.subscribe(changed)
  useLocalePrefs.subscribe((s, old) => {
    if (s.locale !== old.locale) changed()
  })
  useJournal.subscribe((s, old) => {
    if (s.journal !== old.journal) changed()
  })
  useSongs.subscribe((s, old) => {
    const user = state().user
    if (!user || applying) return
    if (s.songs !== old.songs || s.lessonSongs !== old.lessonSongs) saveMidi(user.id)
    if (
      s.best !== old.best ||
      s.scores !== old.scores ||
      s.practice !== old.practice ||
      s.lastSong !== old.lastSong
    )
      changed()
  })
  window.addEventListener("online", refresh)
  window.addEventListener("focus", refresh)
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) location.reload()
  })
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) void sync()
    else void refresh()
  })
  if (channel) channel.onmessage = () => location.reload()
}

export async function authenticate(
  mode: "login" | "register" | "recover",
  fields: Record<string, string>,
  transfer: boolean
) {
  update({ sessionError: undefined })
  const session = await request<Session>(mode, {
    email: fields.email,
    password: fields.password,
    name: fields.name,
    code: fields.code,
    target: Number(fields.target),
    data: mode === "register" && transfer ? snapshot() : undefined,
  })
  if (mode === "register" && transfer) saveMidi(session.user.id)
  apply(session, true)
  if (mode !== "recover") track({ name: mode === "register" ? "sign_up" : "login", method: "email" })
  channel?.postMessage("change")
}
export async function editProfile(name: string, target: number) {
  const user = await request<User>("profile", { id: state().user!.id, name, target }, "PUT")
  update({ user })
  useJournal.setState({ target: user.target })
}
export async function changePassword(current: string, password: string) {
  const session = await request<Session>("password", { id: state().user!.id, password, current }, "PUT")
  update({ code: session.code })
  channel?.postMessage("change")
}
export async function exitAccount(password?: string) {
  const id = state().user!.id
  window.clearTimeout(timer)
  if (password !== undefined) {
    await request("account", { id, password }, "DELETE")
    localStorage.removeItem(pendingKey(id))
    localStorage.removeItem(midiKey(id))
  } else if (state().status !== "expired") {
    if (pending && !sending) await sync()
    await request("logout", { id })
  }
  channel?.postMessage("change")
  rememberSession(false)
  location.replace(localizePath("/conta", localeFromPath(location.pathname)))
}
export async function resolveConflict(useLocal: boolean) {
  const remote = await request<Session>("session")
  if (remote.user?.id !== state().user?.id) throw new Error("A conta mudou. Entre novamente.")
  if (pending) forget(pending)
  if (!useLocal) return apply(remote, false)
  revision = remote.revision
  update({ status: "saving" })
  changed()
  await sync()
}
export function exportData() {
  const json = JSON.stringify({ user: state().user, progress: snapshot() }, null, 2)
  const link = document.createElement("a")
  link.href = URL.createObjectURL(new Blob([json], { type: "application/json" }))
  link.download = "diatonica-progresso.json"
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
