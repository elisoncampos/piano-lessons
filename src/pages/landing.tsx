import { PrivacyButton } from "@/components/analytics"
import { track } from "@/lib/analytics"
import { LanguageSwitch, Link, useMessages } from "@/i18n"
import { useEffect, useRef } from "react"
import Lenis from "lenis"
import "lenis/dist/lenis.css"
import { Navigate } from "@/i18n"
import { ArrowRight, ChevronRight, Menu, X } from "lucide-react"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { Performance } from "@/components/landing/performance"
import { HandScene, ReadingScene } from "@/components/landing/lesson-scenes"
import { Brand } from "@/components/layout/brand"
import { useAccount } from "@/store/account"
import "./landing.css"

const start = "/conta?cadastro"
function Signup({ children }: { children?: string }) {
  const m = useMessages()
  return (
    <Link className="cta" to={start}>
      {children ?? m.landing.createAccountFree}
      <ArrowRight />
    </Link>
  )
}

function MobileMenu() {
  const m = useMessages()
  const sections = [
    ["#aulas", m.landing.sectionTeacher],
    ["#musicas", m.landing.sectionSongs],
    ["#duvidas", m.landing.sectionFaq],
  ] as const
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1001px)")
    const close = () => panel.current?.hidePopover()
    desktop.addEventListener("change", close)
    return () => desktop.removeEventListener("change", close)
  }, [])

  return (
    <>
      <button className="menu-trigger" type="button" popoverTarget="landing-menu" aria-label={m.landing.menu}>
        <Menu aria-hidden="true" />
        <X aria-hidden="true" />
      </button>
      <div id="landing-menu" ref={panel} popover="auto" data-lenis-prevent="">
        <nav aria-label={m.landing.explore}>
          {sections.map(([href, label]) => (
            <a key={href} href={href} onClick={() => panel.current?.hidePopover()}>
              {label}
              <ChevronRight aria-hidden="true" />
            </a>
          ))}
        </nav>
        <div className="menu-account">
          <Link to="/conta">
            {m.nav.signIn} <ArrowRight aria-hidden="true" />
          </Link>
          <ThemeToggle />
        </div>
      </div>
    </>
  )
}

export function LandingPage() {
  const signedIn = useAccount((s) => !!s.user && s.status !== "expired")
  const m = useMessages()
  const sections = [
    ["#aulas", m.landing.sectionTeacher],
    ["#musicas", m.landing.sectionSongs],
    ["#duvidas", m.landing.sectionFaq],
  ] as const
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
        if (href === start || href === "/conta" || href === "/en/conta" || href?.endsWith("/conta?cadastro"))
          track({
            name: "cta_click",
            action: href?.includes("cadastro") || href === start ? "register" : "login",
          })
      }}
    >
      <header>
        <a href="#inicio" aria-label={m.brand.home}>
          <Brand className="w-[155px]" />
        </a>
        <nav aria-label={m.landing.explore}>
          {sections.map(([href, label]) => (
            <a key={href} href={href}>
              {label}
            </a>
          ))}
        </nav>
        <div className="nav-actions">
          <LanguageSwitch />
          <ThemeToggle />
          <Link to="/conta">{m.nav.signIn}</Link>
          <Link className="nav-register" to={start}>
            {m.landing.createAccount}
          </Link>
          <MobileMenu />
        </div>
      </header>
      <main>
        <section className="lead wrap">
          <div className="pitch">
            <h1>
              <span>{m.landing.heroTitleBefore}</span>
              <span>
                <em>{m.landing.heroTitleEm}</em>
              </span>
            </h1>
            <p>{m.landing.heroBody}</p>
            <Signup />
          </div>
          <div className="song-preview" id="musicas">
            <Performance />
            <p>{m.landing.previewHint}</p>
          </div>
        </section>
        <section className="hand-chapter" id="aulas">
          <div className="wrap spread">
            <div className="story">
              <div className="chapter">{m.landing.chapterTeacher}</div>
              <h2>
                {m.landing.teacherTitleBefore}
                <br />
                <em>{m.landing.teacherTitleEm}</em>
              </h2>
              <p>{m.landing.teacherBody1}</p>
              <p>{m.landing.teacherBody2}</p>
              <Signup>{m.landing.startFirstLesson}</Signup>
            </div>
            <HandScene />
          </div>
        </section>
        <section className="score-chapter">
          <div className="wrap">
            <div className="chapter">{m.landing.chapterReading}</div>
            <div className="story">
              <h2>
                {m.landing.readingTitleBefore}
                <br />
                <em>{m.landing.readingTitleEm}</em>
              </h2>
              <p>{m.landing.readingBody}</p>
            </div>
            <ReadingScene />
          </div>
        </section>
        <section className="chord-chapter wrap spread">
          <div className="story">
            <div className="chapter">{m.landing.chapterChords}</div>
            <h2>
              {m.landing.chordsTitleBefore}
              <br />
              <em>{m.landing.chordsTitleEm}</em>
            </h2>
            <p>{m.landing.chordsBody}</p>
          </div>
          <HandScene harmony />
        </section>
        <section id="duvidas" className="wrap faq">
          <h2>
            {m.landing.faqTitleBefore}
            <br />
            <em>{m.landing.faqTitleEm}</em>
          </h2>
          <div>
            {m.landing.faq.map(([title, text]) => (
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
              {m.landing.closingTitleBefore}
              <br />
              <em>{m.landing.closingTitleEm}</em>
            </h2>
            <div>
              <p>{m.landing.closingBody}</p>
              <Signup />
            </div>
          </div>
        </section>
      </main>
      <footer className="wrap">
        <Brand />
        <PrivacyButton />
        <LanguageSwitch />
        <Link to="/conta">{m.nav.signIn}</Link>
      </footer>
    </div>
  )
}
