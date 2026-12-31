import { PrivacyButton } from "@/components/analytics"
import { track } from "@/lib/analytics"
import { useEffect, useRef } from "react"
import Lenis from "lenis"
import "lenis/dist/lenis.css"
import { Link, Navigate } from "react-router"
import { ArrowRight, ChevronRight, Menu, X } from "lucide-react"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { Performance } from "@/components/landing/performance"
import { HandScene, ReadingScene } from "@/components/landing/lesson-scenes"
import { Brand } from "@/components/layout/brand"
import { useAccount } from "@/store/account"
import "./landing.css"

const questions = [
  [
    "Preciso de um piano para começar?",
    "Você pode usar o teclado do computador ou as teclas na tela depois de entrar. Se tiver um piano digital com MIDI, conecte-o ao computador e autorize o acesso ao abrir a aula.",
  ],
  [
    "Preciso saber ler partitura?",
    "Pode começar do zero. A primeira aula mostra onde colocar os dedos. Você pode seguir as notas em cascata e aprender a ler a partitura aos poucos.",
  ],
  [
    "Posso escolher entre C D E e Dó Ré Mi?",
    "Sim. Abra Configurações no cabeçalho e escolha Nomes das notas. A Diatônica começa com C D E e guarda sua escolha neste navegador.",
  ],
  [
    "Como continuo de onde parei?",
    "Entre com a mesma conta para recuperar suas aulas, metas e resultados. Os arquivos MIDI que você importar ficam no dispositivo em que foram abertos.",
  ],
]
const start = "/conta?cadastro"
function Signup({ children = "Criar conta grátis" }: { children?: string }) {
  return (
    <Link className="cta" to={start}>
      {children}
      <ArrowRight />
    </Link>
  )
}

const sections = [
  ["#aulas", "Meu Professor"],
  ["#musicas", "Músicas"],
  ["#duvidas", "Dúvidas"],
] as const

function MobileMenu() {
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1001px)")
    const close = () => panel.current?.hidePopover()
    desktop.addEventListener("change", close)
    return () => desktop.removeEventListener("change", close)
  }, [])

  return (
    <>
      <button className="menu-trigger" type="button" popoverTarget="landing-menu" aria-label="Menu de navegação">
        <Menu aria-hidden="true" />
        <X aria-hidden="true" />
      </button>
      <div id="landing-menu" ref={panel} popover="auto" data-lenis-prevent="">
        <nav aria-label="Conheça a Diatônica">
          {sections.map(([href, label]) => (
            <a key={href} href={href} onClick={() => panel.current?.hidePopover()}>
              {label}
              <ChevronRight aria-hidden="true" />
            </a>
          ))}
        </nav>
        <div className="menu-account">
          <Link to="/conta">Entrar <ArrowRight aria-hidden="true" /></Link>
          <ThemeToggle />
        </div>
      </div>
    </>
  )
}

export function LandingPage() {
  const signedIn = useAccount((s) => !!s.user && s.status !== "expired")
  useEffect(() => {
    if (signedIn) return
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    let scroll: Lenis | undefined
    function sync() {
      scroll?.destroy()
      scroll = motion.matches ? undefined : new Lenis({ autoRaf: true, anchors: true, lerp: 0.14 })
    }
    sync()
    motion.addEventListener("change", sync)
    return () => {
      motion.removeEventListener("change", sync)
      scroll?.destroy()
    }
  }, [signedIn])
  if (signedIn) return <Navigate to="/aprender" replace />
  return (
    <div
      className="diatonica landing"
      id="inicio"
      onClickCapture={(e) => {
        const href = e.target instanceof Element ? e.target.closest("a")?.getAttribute("href") : null
        if (href === start || href === "/conta") track({ name: "cta_click", action: href === start ? "register" : "login" })
      }}
    >
      <header>
        <a href="#inicio" aria-label="Diatônica — voltar ao início">
          <Brand className="w-[155px]" />
        </a>
        <nav aria-label="Conheça a Diatônica">
          {sections.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
        </nav>
        <div className="nav-actions">
          <ThemeToggle />
          <Link to="/conta">Entrar</Link>
          <Link className="nav-register" to={start}>
            Criar conta
          </Link>
          <MobileMenu />
        </div>
      </header>
      <main>
        <section className="lead wrap">
          <div className="pitch">
            <h1>
              <span>Aprenda piano </span>
              <span>
                <em>no seu ritmo.</em>
              </span>
            </h1>
            <p>
              Siga as notas na tela e veja qual dedo usar. O Meu Professor acompanha cada tecla e espera você
              acertar.
            </p>
            <Signup />
          </div>
          <div className="song-preview" id="musicas">
            <Performance />
            <p>Use o teclado do computador, toque na tela ou conecte um piano MIDI.</p>
          </div>
        </section>
        <section className="hand-chapter" id="aulas">
          <div className="wrap spread">
            <div className="story">
              <div className="chapter">01 / Meu Professor</div>
              <h2>
                Qual dedo <br />
                <em>vai aqui?</em>
              </h2>
              <p>
                Na primeira aula, siga o polegar, o indicador e o médio em três teclas vizinhas. A mão em 3D
                mostra o movimento e o exercício avança quando você acerta.
              </p>
              <p>Quer conferir seu dedilhado? Ative a câmera durante a prática guiada.</p>
              <Signup>Começar minha primeira aula</Signup>
            </div>
            <HandScene />
          </div>
        </section>
        <section className="score-chapter">
          <div className="wrap">
            <div className="chapter">02 / Leitura de partitura</div>
            <div className="story">
              <h2>
                O que está escrito
                <br />
                <em>vira música.</em>
              </h2>
              <p>
                Acompanhe a linha de leitura. Cada nota na pauta tem uma barra logo abaixo que mostra por
                quanto tempo segurar a tecla.
              </p>
            </div>
            <ReadingScene />
          </div>
        </section>
        <section className="chord-chapter wrap spread">
          <div className="story">
            <div className="chapter">03 / Acordes e escalas</div>
            <h2>
              Três notas,
              <br />
              <em>um acorde.</em>
            </h2>
            <p>
              Veja quais teclas tocar juntas. Treine a troca entre acordes e aprenda a passar o polegar por
              baixo dos outros dedos para subir e descer escalas.
            </p>
          </div>
          <HandScene harmony />
        </section>
        <section id="duvidas" className="wrap faq">
          <h2>
            Antes de <br />
            <em>começar.</em>
          </h2>
          <div>
            {questions.map(([title, text]) => (
              <div key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="closing">
          <div className="wrap">
            <h2>
              Sua primeira <br />
              <em>música.</em>
            </h2>
            <div>
              <p>Crie sua conta, escolha uma meta diária e continue sempre de onde parou.</p>
              <Signup />
            </div>
          </div>
        </section>
      </main>
      <footer className="wrap">
        <Brand />
        <PrivacyButton />
        <Link to="/conta">Entrar</Link>
      </footer>
    </div>
  )
}
