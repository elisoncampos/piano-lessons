import { useRef } from "react"
import { Link, Navigate } from "react-router"
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  AudioLinesIcon,
  HandIcon,
  ListMusicIcon,
  Music2Icon,
  PianoIcon,
  PlayIcon,
  PlusIcon,
  ScanLineIcon,
  ChartNoAxesCombinedIcon,
} from "lucide-react"

import { Brand } from "@/components/layout/brand"
import { FirstNotes } from "@/components/landing/first-notes"
import { staticSite, useAccount } from "@/store/account"
import "./landing.css"

const start = staticSite ? "/aprender" : "/conta?cadastro"
const lessons = [
  {
    icon: HandIcon,
    title: "Primeiros passos",
    text: "Posição das mãos e primeiras notas",
    to: "/licao/postura",
  },
  {
    icon: ListMusicIcon,
    title: "Leitura de partitura",
    text: "Claves, ritmo e leitura com as duas mãos",
    to: "/partitura",
  },
  { icon: PianoIcon, title: "Acordes e escalas", text: "Técnica, dedilhado e harmonia", to: "/acordes" },
  { icon: Music2Icon, title: "Músicas", text: "Notas em cascata e partitura opcional", to: "/musicas" },
]
const questions = [
  [
    "Preciso ter um piano em casa?",
    "Você pode começar pelo teclado do computador ou tocar nas teclas da tela. Se tiver um instrumento com MIDI, conecte-o ao computador e autorize o acesso no navegador ao abrir uma aula.",
  ],
  [
    "Posso começar sem saber ler partitura?",
    "Sim. A primeira aula mostra onde colocar os dedos e quais teclas tocar. Nas músicas, siga as notas em cascata. Quando quiser ver a partitura junto, use o botão Partitura ou pressione M.",
  ],
  [
    "Como o professor acompanha o que eu toco?",
    "O Meu Professor compara as notas do teclado virtual ou MIDI com o exercício. Você pode ativar a câmera para conferir os dedos durante a prática guiada. As imagens ficam no seu dispositivo.",
  ],
  [
    "Onde fica salvo o meu progresso?",
    staticSite
      ? "Seu progresso fica salvo neste navegador. Volte no mesmo dispositivo para continuar de onde parou."
      : "Como visitante, você estuda neste navegador. Ao criar uma conta, pode copiar seu progresso e continuar em outros dispositivos. Os arquivos MIDI ficam no dispositivo em que você os abriu.",
  ],
]

export function LandingPage() {
  const demo = useRef<{ play: () => void }>(null)
  const user = useAccount((s) => s.user)
  if (user) return <Navigate to="/aprender" replace />

  return (
    <div className="diatonica landing">
      <header className="landing-width flex h-[72px] items-center justify-between gap-3 md:h-[84px]">
        <Brand className="w-[120px] min-[400px]:w-[134px] md:w-[158px]" />
        <nav
          aria-label="Conheça a Diatônica"
          className="hidden items-center gap-9 text-[14px] font-medium text-zinc-300 lg:flex"
        >
          <a href="#como-funciona">Como funciona</a>
          <a href="#aulas">Aulas</a>
          <a href="#duvidas">Dúvidas</a>
        </nav>
        <div className="flex items-center gap-4 text-[13px] font-medium sm:gap-8 sm:text-sm">
          {!staticSite && <Link to="/conta">Entrar</Link>}
          <Link to={start} className="gold-action nav-action">
            Começar grátis
          </Link>
        </div>
      </header>

      <main>
        <section className="intro" aria-labelledby="intro-title">
          <img fetchPriority="high" className="studio" src="/piano-studio.webp" alt="" />
          <div className="landing-width intro-copy">
            <p className="eyebrow">
              <AudioLinesIcon className="size-5" /> Aulas de piano interativas
            </p>
            <h1 id="intro-title">
              Do primeiro dó
              <br />
              <em>à sua música.</em>
            </h1>
            <p className="intro-description">
              Aprenda piano com o Meu Professor. Ele guia seus dedos, acompanha cada nota e espera você
              acertar.
            </p>
            <div className="intro-actions flex items-center gap-3 sm:gap-4">
              <Link to={start} className="gold-action">
                Começar grátis <ArrowRightIcon />
              </Link>
              <button className="outline-action" onClick={() => demo.current?.play()}>
                <PlayIcon className="fill-current" /> Experimentar
              </button>
            </div>
          </div>
        </section>
        <div className="landing-width">
          <FirstNotes ref={demo} />
          <section
            id="como-funciona"
            className="landing-section grid items-center gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-20"
          >
            <div>
              <p className="eyebrow">Como funciona</p>
              <h2>
                Um professor <br />
                <em>ao seu lado.</em>
              </h2>
              <ul className="mt-8 grid gap-6 text-[15px] leading-relaxed text-zinc-400">
                <li className="flex gap-4">
                  <HandIcon />
                  <div>
                    <strong>Siga os dedos.</strong> A mão 3D mostra como alcançar cada nota e quando levantar
                    os dedos.
                  </div>
                </li>
                <li className="flex gap-4">
                  <ScanLineIcon />
                  <div>
                    <strong>Pratique no seu tempo.</strong> O exercício espera pela tecla certa. Com a câmera
                    opcional, você também pode conferir o dedilhado.
                  </div>
                </li>
                <li className="flex gap-4">
                  <ChartNoAxesCombinedIcon />
                  <div>
                    <strong>Retome de onde parou.</strong> Acompanhe sua meta diária e reveja os trechos que
                    pedem mais prática.
                  </div>
                </li>
              </ul>
            </div>
            <Link to="/licao/ler-juntas" className="lesson-preview group">
              <img
                loading="lazy"
                width="906"
                height="596"
                src="/aula-piano.webp"
                alt="Duas mãos em 3D sobre as teclas de um exercício de leitura de partitura"
              />
              <span className="flex items-center justify-between gap-2 border-t border-white/10 px-5 py-4 text-sm font-medium text-zinc-200">
                Experimentar a aula de partitura <ArrowUpRightIcon className="size-5 text-[#ffbc25]" />
              </span>
            </Link>
          </section>
          <section id="aulas" className="landing-section border-t border-white/10">
            <p className="eyebrow">Aulas</p>
            <h2>
              Por onde <em>começar?</em>
            </h2>
            <div className="mt-10">
              {lessons.map(({ icon: Icon, title, text, to }, i) => (
                <Link key={to} to={to} className="lesson-link group">
                  <span className="hidden font-mono text-sm text-zinc-500 sm:block">0{i + 1}</span>
                  <Icon strokeWidth={1.6} className="size-6 text-[#ffbf2d]" />
                  <h3 className="text-xl font-medium tracking-tight sm:text-2xl">{title}</h3>
                  <span className="text-sm text-zinc-400 sm:text-base">{text}</span>
                  <ArrowUpRightIcon
                    strokeWidth={1.6}
                    className="size-6 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1"
                  />
                </Link>
              ))}
            </div>
            <Link
              className="mt-8 inline-flex items-center gap-2 font-medium text-[#ffc034] hover:underline"
              to="/aprender"
            >
              Ver todas as aulas <ArrowRightIcon className="size-5" />
            </Link>
          </section>
          <section
            id="duvidas"
            className="landing-section grid gap-8 border-t border-white/10 lg:grid-cols-[0.9fr_1.3fr]"
          >
            <div>
              <p className="eyebrow">Dúvidas</p>
              <h2>
                Perguntas <em>frequentes.</em>
              </h2>
            </div>
            <div>
              {questions.map(([title, text]) => (
                <details key={title} className="group border-b border-white/15">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-lg font-medium">
                    {title}
                    <PlusIcon className="size-5 shrink-0 text-[#ffc034] group-open:rotate-45" />
                  </summary>
                  <p className="max-w-prose pb-7 leading-relaxed text-zinc-400">{text}</p>
                </details>
              ))}
            </div>
          </section>
          <section className="landing-section text-center">
            <h2>
              Vamos <em>tocar?</em>
            </h2>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-6">
              <Link className="gold-action" to={start}>
                Começar grátis <ArrowRightIcon />
              </Link>
              {!staticSite && (
                <Link to="/aprender" className="text-sm font-medium hover:underline">
                  Continuar como visitante
                </Link>
              )}
            </div>
          </section>
        </div>
      </main>
      <footer className="landing-width flex flex-wrap items-center justify-between gap-5 border-t border-white/10 py-10 text-sm text-zinc-300">
        <Brand />
        <div className="flex gap-6">
          <Link to="/aprender">Aulas</Link>
          <Link to="/progresso">Progresso</Link>
          {!staticSite && <Link to="/conta">Entrar</Link>}
        </div>
      </footer>
    </div>
  )
}
