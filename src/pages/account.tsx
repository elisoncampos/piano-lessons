import { PrivacyButton } from "@/components/analytics"
import { useId, useLayoutEffect, useState, type FormEvent, type ReactNode } from "react"
import { useLocation, useNavigate, useSearchParams } from "react-router"
import { Link, useLocale, useLocaleLink, useMessages } from "@/i18n"
import {
  ArrowRightIcon,
  CheckIcon,
  CloudCheckIcon,
  CopyIcon,
  DownloadIcon,
  EyeIcon,
  EyeOffIcon,
  KeyRoundIcon,
  LogOutIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { Brand } from "@/components/layout/brand"
import { Button } from "@/components/ui/button"
import {
  authenticate,
  changePassword,
  checkSession,
  editProfile,
  exitAccount,
  exportData,
  hasGuestData,
  resolveConflict,
  staticSite,
  sync,
  useAccount,
} from "@/store/account"
import { useJournal } from "@/store/journal"
import { dailyGoals } from "../../shared/journey"

const panel = "rounded-2xl border bg-card p-5 sm:p-7"
const muted = "text-sm text-muted-foreground"
const link = "font-medium underline-offset-4 hover:underline"
const action = "h-11 bg-amber-400 px-5 font-semibold text-slate-950 hover:bg-amber-300"

function Field({
  label,
  name,
  type = "text",
  autoComplete,
  aside,
  value,
}: {
  label: string
  name: string
  type?: string
  autoComplete?: string
  aside?: ReactNode
  value?: string
}) {
  const id = useId()
  const [visible, show] = useState(false)
  const m = useMessages()
  const password = type === "password"
  return (
    <div className="grid min-w-0 gap-1.5 text-sm font-medium">
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <label htmlFor={id}>{label}</label>
        {aside}
      </div>
      <div className="relative">
        <input
          required
          id={id}
          name={name}
          type={password && visible ? "text" : type}
          defaultValue={value}
          autoComplete={autoComplete}
          minLength={password ? 10 : name === "code" ? 32 : 1}
          maxLength={password ? 128 : name === "code" ? 32 : type === "email" ? 254 : 50}
          className={
            "h-11 w-full min-w-0 rounded-lg border bg-background px-3 text-base font-normal outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/25" +
            (password ? " pr-12" : "")
          }
        />
        {password && (
          <button
            type="button"
            aria-label={visible ? m.auth.hidePassword : m.auth.showPassword}
            aria-controls={id}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted-foreground hover:text-foreground"
            onClick={() => show(!visible)}
          >
            {visible ? <EyeOffIcon className="size-[18px]" /> : <EyeIcon className="size-[18px]" />}
          </button>
        )}
      </div>
    </div>
  )
}

function Target({ value }: { value: number }) {
  const m = useMessages()
  const labels = [m.auth.goalLight, m.auth.goalRegular, m.auth.goalIntense]
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{m.auth.dailyGoal}</legend>
      <div className="grid grid-cols-3 gap-2">
        {dailyGoals.map((xp, i) => (
          <label
            key={xp}
            className="cursor-pointer rounded-xl border p-2 text-center text-sm has-checked:border-amber-500 has-checked:bg-amber-500/10 has-focus-visible:ring-2"
          >
            <input type="radio" name="target" value={xp} defaultChecked={value === xp} className="sr-only" />
            <b>{xp} XP</b>
            <span className="block text-xs text-muted-foreground">{labels[i]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function Submit({
  children,
  onSubmit,
  label,
  danger = false,
}: {
  children?: ReactNode
  onSubmit: (fields: Record<string, string>) => Promise<void>
  label: string
  danger?: boolean
}) {
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const m = useMessages()
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const values = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    setBusy(true)
    setError("")
    try {
      await onSubmit(values)
    } catch (err) {
      setError(err instanceof Error ? err.message : m.auth.formError)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={send} className="grid min-w-0 gap-4">
      {children}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button
        disabled={busy}
        type="submit"
        className={danger ? "h-10" : action}
        variant={danger ? "destructive" : "default"}
      >
        {busy ? m.auth.wait : label}
        {!danger && <ArrowRightIcon />}
      </Button>
    </form>
  )
}

function AccessFrame({ children, savingCode = false }: { children: ReactNode; savingCode?: boolean }) {
  const m = useMessages()
  const logo = <Brand className="w-[132px] md:w-[155px]" />
  return (
    <div className="diatonica access">
      <header>
        {savingCode ? (
          logo
        ) : (
          <Link to="/" aria-label={m.auth.homeAria}>
            {logo}
          </Link>
        )}
        <ThemeToggle />
      </header>
      <main className="access-content">
        {children}
        <PrivacyButton />
      </main>
    </div>
  )
}

function useDestination() {
  const from = useLocation().state?.from
  return typeof from === "string" && /^\/[a-z]/.test(from) && !from.includes("\\") ? from : undefined
}

function Access() {
  const from = useDestination()
  const expired = useAccount((s) => s.status === "expired")
  const [query] = useSearchParams()
  const mode = query.has("cadastro") ? "register" : query.has("recuperar") ? "recover" : "login"
  const signup = mode === "register"
  const reset = mode === "recover"
  const next = useNavigate()
  const href = useLocaleLink()
  const locale = useLocale()
  const target = useJournal((s) => s.target)
  const message = useAccount((s) => s.message)
  const sessionError = useAccount((s) => s.sessionError)
  const m = useMessages()
  if (staticSite) {
    const published = "https://www.diatonica.com.br" + (locale === "en" ? "/en/conta" : "/conta")
    return (
      <AccessFrame>
        <h1 className="text-2xl font-semibold">{m.auth.previewTitle}</h1>
        <p className="my-5">{m.auth.previewBody}</p>
        <a className={link} href={published}>
          {m.auth.previewCta}
        </a>
      </AccessFrame>
    )
  }
  return (
    <AccessFrame>
      <div className="access-intro">
        <h1>
          {signup ? (
            <>
              {m.auth.createBefore}
              <em>{m.auth.createEm}</em>
            </>
          ) : reset ? (
            <>
              {m.auth.recoverBefore}
              <em>{m.auth.recoverEm}</em>
            </>
          ) : (
            <>
              {m.auth.signInBefore}
              <em>{m.auth.signInEm}</em>
            </>
          )}
        </h1>
        <p>
          {signup ? m.auth.haveAccountPrompt : reset ? m.auth.recoverHint : m.auth.firstTime}
          <Link state={{ from }} to={mode === "login" ? "/conta?cadastro" : "/conta"}>
            {mode === "login" ? m.auth.freeAccount : reset ? m.auth.backToSignIn : m.nav.signIn}
          </Link>
        </p>
      </div>
      {sessionError && (
        <div role="status" className="mb-5 text-sm text-muted-foreground">
          {sessionError}{" "}
          <button type="button" className={link} onClick={() => void checkSession()}>
            {m.auth.retrySession}
          </button>
        </div>
      )}
      {message && <p className="mb-3 text-sm text-amber-600">{message}</p>}
      <Submit
        key={mode}
        label={signup ? m.auth.submitRegister : reset ? m.auth.submitRecover : m.auth.submitSignIn}
        onSubmit={async (fields) => {
          await authenticate(mode, fields, fields.transfer === "on")
          if (mode === "login") next(from ?? href("/aprender"), { replace: true })
        }}
      >
        {signup && <Field name="name" label={m.auth.name} autoComplete="name" />}
        <Field name="email" label={m.auth.email} type="email" autoComplete="username" />
        {reset && <Field name="code" label={m.auth.recoveryCode} autoComplete="off" />}
        <Field
          name="password"
          label={reset ? m.auth.newPassword : m.auth.password}
          aside={
            mode === "login" ? (
              <Link className="text-[13px]" state={{ from }} to="/conta?recuperar">
                {m.auth.forgotPassword}
              </Link>
            ) : (
              <span className="text-xs font-normal text-muted-foreground">{m.auth.minPassword}</span>
            )
          }
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
        />
        {signup && (
          <>
            <Target value={target} />
            {!expired && hasGuestData() && (
              <label className="flex items-start gap-2 text-sm">
                <input className="mt-1 shrink-0 accent-amber-500" type="checkbox" name="transfer" />
                <span>
                  {m.auth.transferTitle}
                  <small className="mt-1 block text-muted-foreground">{m.auth.transferHint}</small>
                </span>
              </label>
            )}
            <p className="text-xs leading-relaxed text-muted-foreground">{m.auth.privacyNote}</p>
          </>
        )}
      </Submit>
    </AccessFrame>
  )
}

function Recovery({ code }: { code: string }) {
  const from = useDestination()
  const navigate = useNavigate()
  const [query] = useSearchParams()
  const [copied, setCopied] = useState(false)
  const href = useLocaleLink()
  const m = useMessages()
  return (
    <AccessFrame savingCode>
      <KeyRoundIcon className="mb-4 size-8 text-amber-500" />
      <h1 className="text-2xl font-semibold">{m.auth.saveCodeTitle}</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{m.auth.saveCodeBody}</p>
      <div className="my-6 grid gap-3 rounded-xl bg-muted p-4 text-center">
        <code className="break-all select-all">{code}</code>
        <Button
          variant="outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code)
              setCopied(true)
            } catch {
              toast.error(m.auth.copyManual)
            }
          }}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
          {copied ? m.auth.copied : m.auth.copyCode}
        </Button>
      </div>
      <Button
        className={action + " access-continue w-full"}
        onClick={() => {
          useAccount.setState({ code: undefined })
          navigate(from ?? href(query.has("cadastro") ? "/aprender" : "/progresso"), { replace: true })
        }}
      >
        {query.has("cadastro") ? m.auth.savedCodeStart : m.auth.savedCode} <ArrowRightIcon />
      </Button>
    </AccessFrame>
  )
}

function Profile() {
  const { user, status, message } = useAccount()
  const m = useMessages()
  const statusLabels = {
    guest: m.auth.statusGuest,
    saving: m.auth.statusSaving,
    synced: m.auth.statusSynced,
    conflict: m.auth.statusConflict,
    expired: m.auth.statusExpired,
    offline: m.auth.statusOffline,
  }
  if (!user) return null
  return (
    <div className="mx-auto grid max-w-4xl gap-5 p-4 py-8 sm:p-9 md:grid-cols-2">
      <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2">
        <h1 className="text-3xl font-semibold tracking-tight">{m.auth.myAccount}</h1>
        <Link to="/progresso" className={link + " text-sm"}>
          {m.auth.seeProgress}
        </Link>
      </div>
      <div className={panel}>
        <h2 className="mb-1 text-lg font-semibold">{m.auth.studyProfile}</h2>
        <p className={muted + " mb-5 break-all"}>{user.email}</p>
        <Submit
          key={user.target}
          label={m.auth.saveChanges}
          onSubmit={async (f) => {
            await editProfile(f.name, Number(f.target))
            toast.success(m.auth.profileUpdated)
          }}
        >
          <Field name="name" label={m.auth.name} value={user.name} autoComplete="name" />
          <Target value={user.target} />
        </Submit>
      </div>
      <div className={panel + " flex flex-col gap-4"}>
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <CloudCheckIcon className="size-5" />
          {statusLabels[status]}
        </h2>
        <p className={muted}>{m.auth.syncHelp}</p>
        {message && (
          <p role="alert" className="text-sm text-amber-700 dark:text-amber-300">
            {message}
          </p>
        )}
        {status === "conflict" && (
          <div className="grid gap-2">
            <p className={muted}>{m.auth.conflictChoose}</p>
            <Submit label={m.auth.useServer} onSubmit={() => resolveConflict(false)} />
            <Submit label={m.auth.useLocal} danger onSubmit={() => resolveConflict(true)} />
          </div>
        )}
        {status === "offline" && (
          <Button variant="secondary" onClick={() => void sync()}>
            {m.auth.trySync}
          </Button>
        )}
        <PrivacyButton />
        <Button className="mt-auto" variant="outline" onClick={exportData}>
          <DownloadIcon /> {m.auth.exportProgress}
        </Button>
        <Button
          variant="secondary"
          onClick={() => void exitAccount().catch((err) => toast.error(err.message))}
        >
          <LogOutIcon />
          {status === "expired" ? m.auth.signInAgain : m.auth.signOutAccount}
        </Button>
      </div>
      <details className={panel + " self-start"}>
        <summary className="cursor-pointer font-medium">{m.auth.changePassword}</summary>
        <p className={muted + " my-3"}>{m.auth.changePasswordHelp}</p>
        <Submit label={m.auth.updatePassword} onSubmit={(f) => changePassword(f.current, f.password)}>
          <Field label={m.auth.currentPassword} name="current" type="password" autoComplete="current-password" />
          <Field
            label={m.auth.newPasswordMin}
            name="password"
            type="password"
            autoComplete="new-password"
          />
        </Submit>
      </details>
      <details className={panel + " self-start"}>
        <summary className="cursor-pointer font-medium text-destructive">
          <Trash2Icon className="mr-2 inline size-4" />
          {m.auth.deleteSummary}
        </summary>
        <p className={muted + " my-3"}>{m.auth.deleteHelp}</p>
        <Submit label={m.auth.deleteForever} danger onSubmit={(f) => exitAccount(f.password)}>
          <Field label={m.auth.confirmPassword} type="password" name="password" autoComplete="current-password" />
        </Submit>
      </details>
    </div>
  )
}
export function AccountPage() {
  const { user, code, status } = useAccount()
  const [query] = useSearchParams()
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
    document.querySelector("main")?.scrollTo(0, 0)
  }, [user, code, query])
  if (!user || status === "expired") return <Access />
  return code ? <Recovery code={code} /> : <Profile />
}
