import { useId, useLayoutEffect, useState, type FormEvent, type ReactNode } from "react"
import { Link, useLocation, useNavigate, useSearchParams } from "react-router"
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
const statusLabels = {
  guest: "Neste navegador",
  saving: "Salvando…",
  synced: "Sincronizado",
  conflict: "Conflito de versões",
  expired: "Sessão expirada",
  offline: "Sincronização pendente",
}

function Field({
  label,
  name,
  type = "text",
  autoComplete,
  value,
}: {
  label: string
  name: string
  type?: string
  autoComplete?: string
  value?: string
}) {
  const id = useId()
  const [visible, show] = useState(false)
  const password = type === "password"
  return (
    <div className="grid min-w-0 gap-1.5 text-sm font-medium">
      <label htmlFor={id}>{label}</label>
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
            aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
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
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">Meta diária</legend>
      <div className="grid grid-cols-3 gap-2">
        {dailyGoals.map((xp, i) => (
          <label
            key={xp}
            className="cursor-pointer rounded-xl border p-2 text-center text-sm has-checked:border-amber-500 has-checked:bg-amber-500/10 has-focus-visible:ring-2"
          >
            <input type="radio" name="target" value={xp} defaultChecked={value === xp} className="sr-only" />
            <b>{xp} XP</b>
            <span className="block text-xs text-muted-foreground">{["Leve", "Regular", "Intensa"][i]}</span>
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
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const values = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    setBusy(true)
    setError("")
    try {
      await onSubmit(values)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível concluir. Tente de novo.")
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
        {busy ? "Aguarde…" : label}
        {!danger && <ArrowRightIcon />}
      </Button>
    </form>
  )
}

function AccessFrame({
  children,
  signup = false,
  savingCode = false,
}: {
  children: ReactNode
  signup?: boolean
  savingCode?: boolean
}) {
  const logo = <Brand className="w-36 lg:w-[168px]" />
  return (
    <main className="diatonica access">
      <aside className="access-photo text-white">
        <div className="flex items-center justify-between">
          {savingCode ? (
            logo
          ) : (
            <Link to="/" className="self-start" aria-label="Diatônica, página inicial">
              {logo}
            </Link>
          )}
          <ThemeToggle />
        </div>
        <div className="hidden lg:block">
          <p className="text-[clamp(44px,4.8vw,84px)] leading-[1.05] font-medium tracking-[-.055em]">
            {signup ? (
              <>
                Do primeiro dó
                <br />
                <em>à sua música.</em>
              </>
            ) : (
              <>
                Seu piano,
                <br />
                <em>no seu ritmo.</em>
              </>
            )}
          </p>
          <p className="mt-5 max-w-[370px] text-base leading-relaxed text-zinc-300">
            {signup
              ? "Escolha sua meta e comece a tocar com o Meu Professor desde a primeira aula."
              : "Suas aulas, seu plano de estudo e seu progresso acompanham você em qualquer dispositivo."}
          </p>
        </div>
      </aside>
      <div className="access-content">
        <div className="mx-auto w-full max-w-[410px]">{children}</div>
      </div>
    </main>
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
  const target = useJournal((s) => s.target)
  const message = useAccount((s) => s.message)
  if (staticSite) {
    return (
      <AccessFrame>
        <h1 className="text-2xl font-semibold">Contas indisponíveis nesta prévia</h1>
        <p className="my-5">As aulas exigem uma conta. Acesse a Diatônica para entrar ou se cadastrar.</p>
        <a className={link} href="https://piano-lessons-delta.vercel.app/conta">
          Ir para a Diatônica
        </a>
      </AccessFrame>
    )
  }
  return (
    <AccessFrame signup={signup}>
      <h1 className="mb-2 text-[34px] leading-tight font-semibold tracking-[-.045em]">
        {signup ? "Crie sua conta" : reset ? "Recuperar acesso" : "Entrar na Diatônica"}
      </h1>
      <p className="mb-6 text-sm leading-relaxed text-muted-foreground">
        {signup
          ? "Já tem uma conta? "
          : reset
            ? "Use o código que você guardou ao criar a conta ou trocar a senha. "
            : "Primeira vez aqui? "}
        <Link
          className={link + " text-amber-800 dark:text-amber-300"}
          state={{ from }}
          to={mode === "login" ? "/conta?cadastro" : "/conta"}
        >
          {mode === "login" ? "Criar conta grátis" : "Entrar"}
        </Link>
      </p>
      {message && <p className="mb-3 text-sm text-amber-600">{message}</p>}
      <Submit
        key={mode}
        label={signup ? "Criar conta" : reset ? "Redefinir senha" : "Entrar"}
        onSubmit={async (fields) => {
          await authenticate(mode, fields, fields.transfer === "on")
          if (mode === "login") next(from ?? "/aprender", { replace: true })
        }}
      >
        {signup && <Field name="name" label="Nome" autoComplete="name" />}
        <Field name="email" label="E-mail" type="email" autoComplete="username" />
        {reset && <Field name="code" label="Código de recuperação" autoComplete="off" />}
        <Field
          name="password"
          label={reset ? "Nova senha" : signup ? "Senha · mínimo de 10 caracteres" : "Senha"}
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
                  Importar o progresso antigo deste navegador.
                  <small className="mt-1 block text-muted-foreground">
                    A cópia local será preservada. Seus arquivos MIDI ficam neste dispositivo.
                  </small>
                </span>
              </label>
            )}
            <p className="text-xs leading-relaxed text-muted-foreground">
              Sua conta salva o histórico de estudo, títulos das músicas e resultados. As imagens da câmera
              ficam no dispositivo.
            </p>
          </>
        )}
        {mode === "login" && (
          <Link
            className={link + " justify-self-end text-sm text-muted-foreground"}
            state={{ from }}
            to="/conta?recuperar"
          >
            Esqueci a senha
          </Link>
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
  return (
    <AccessFrame savingCode>
      <KeyRoundIcon className="mb-4 size-8 text-amber-500" />
      <h1 className="text-2xl font-semibold">Guarde este código</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        Você vai precisar dele se esquecer a senha. Ele aparece só agora e substitui qualquer código anterior.
        Salve em um lugar seguro.
      </p>
      <div className="my-6 grid gap-3 rounded-xl bg-muted p-4 text-center">
        <code className="break-all select-all">{code}</code>
        <Button
          variant="outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code)
              setCopied(true)
            } catch {
              toast.error("Selecione o código acima e copie manualmente.")
            }
          }}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
          {copied ? "Copiado" : "Copiar código"}
        </Button>
      </div>
      <Button
        className={action + " w-full"}
        onClick={() => {
          useAccount.setState({ code: undefined })
          navigate(from ?? (query.has("cadastro") ? "/aprender" : "/progresso"), { replace: true })
        }}
      >
        {query.has("cadastro") ? "Guardei o código, começar aulas" : "Guardei o código"} <ArrowRightIcon />
      </Button>
    </AccessFrame>
  )
}

function Profile() {
  const { user, status, message } = useAccount()
  if (!user) return null
  return (
    <div className="mx-auto grid max-w-4xl gap-5 p-4 py-8 sm:p-9 md:grid-cols-2">
      <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2">
        <h1 className="text-3xl font-semibold tracking-tight">Minha conta</h1>
        <Link to="/progresso" className={link + " text-sm"}>
          Ver progresso →
        </Link>
      </div>
      <div className={panel}>
        <h2 className="mb-1 text-lg font-semibold">Perfil de estudo</h2>
        <p className={muted + " mb-5 break-all"}>{user.email}</p>
        <Submit
          key={user.target}
          label="Salvar alterações"
          onSubmit={async (f) => {
            await editProfile(f.name, Number(f.target))
            toast.success("Perfil atualizado")
          }}
        >
          <Field name="name" label="Nome" value={user.name} autoComplete="name" />
          <Target value={user.target} />
        </Submit>
      </div>
      <div className={panel + " flex flex-col gap-4"}>
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <CloudCheckIcon className="size-5" />
          {statusLabels[status]}
        </h2>
        <p className={muted}>
          As aulas, o plano do professor e seus resultados acompanham a conta. Os arquivos MIDI e as
          configurações ficam neste navegador.
        </p>
        {message && (
          <p role="alert" className="text-sm text-amber-700 dark:text-amber-300">
            {message}
          </p>
        )}
        {status === "conflict" && (
          <div className="grid gap-2">
            <p className={muted}>
              A versão escolhida substitui a outra. Exporte a cópia local antes de decidir.
            </p>
            <Submit label="Usar versão do servidor" onSubmit={() => resolveConflict(false)} />
            <Submit label="Substituir pelo treino local" danger onSubmit={() => resolveConflict(true)} />
          </div>
        )}
        {status === "offline" && (
          <Button variant="secondary" onClick={() => void sync()}>
            Tentar sincronizar
          </Button>
        )}
        <Button className="mt-auto" variant="outline" onClick={exportData}>
          <DownloadIcon /> Exportar progresso
        </Button>
        <Button
          variant="secondary"
          onClick={() => void exitAccount().catch((err) => toast.error(err.message))}
        >
          <LogOutIcon />
          {status === "expired" ? "Entrar novamente" : "Sair da conta"}
        </Button>
      </div>
      <details className={panel + " self-start"}>
        <summary className="cursor-pointer font-medium">Trocar senha</summary>
        <p className={muted + " my-3"}>
          Você receberá um novo código de recuperação. As outras sessões serão encerradas.
        </p>
        <Submit label="Atualizar senha" onSubmit={(f) => changePassword(f.current, f.password)}>
          <Field label="Senha atual" name="current" type="password" autoComplete="current-password" />
          <Field
            label="Nova senha · mínimo de 10 caracteres"
            name="password"
            type="password"
            autoComplete="new-password"
          />
        </Submit>
      </details>
      <details className={panel + " self-start"}>
        <summary className="cursor-pointer font-medium text-destructive">
          <Trash2Icon className="mr-2 inline size-4" />
          Excluir conta
        </summary>
        <p className={muted + " my-3"}>
          Essa ação apaga a conta, o progresso no servidor e os MIDIs dessa conta neste navegador. É
          definitiva. Exporte seus dados antes.
        </p>
        <Submit label="Excluir definitivamente" danger onSubmit={(f) => exitAccount(f.password)}>
          <Field label="Confirme sua senha" type="password" name="password" autoComplete="current-password" />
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
