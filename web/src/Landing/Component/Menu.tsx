import { useEffect, useId, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { useAuth } from '../../api/session'
import { loadUrdu, loadUrduFontCss } from '../../i18n'
import { transitionTo } from '../../components/PageTransition'
import { whenIdle } from '../whenIdle.ts'

/** `key` names both the label (nav.<key>) and the hint (menu.hints.<key>) in the locale files. */
interface NavLink {
  key: string
  href: string
}

const MAIN: NavLink[] = [
  { key: 'dashboard', href: '/dashboard' },
  { key: 'risk', href: '/risk' },
  { key: 'shelters', href: '/shelters' },
  { key: 'safety', href: '/safety' },
]

/** Second row of links, chosen by the signed-in role (the same rules as the inner pages' header). */
const link = (key: string): NavLink => ({ key, href: '/' + key })

function secondaryLinks(role: string | undefined): { heading: string; links: NavLink[] } {
  if (role === 'ADMIN') return { heading: 'menu.staff', links: ['alerts', 'incidents', 'relief', 'admin'].map(link) }
  if (role === 'RESPONDER' || role === 'COORDINATOR') return { heading: 'menu.staff', links: ['incidents', 'relief'].map(link) }
  if (role === 'RESIDENT') return { heading: 'menu.community', links: ['request-help', 'alerts'].map(link) }
  return { heading: 'menu.community', links: [link('request-help')] }
}

const URDU_FONT = '400 1em "Noto Nastaliq Urdu"'

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/*
 * Menu alt 02 by krystonschwarze (coolicons), CC Attribution:
 * https://www.svgrepo.com/svg/511065/menu-alt-02/ and https://github.com/krystonschwarze/coolicons
 */
function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" width="1.15em" height="1.15em" fill="none" aria-hidden="true" focusable="false" className="rtl:-scale-x-100">
      <path d="M11 17H19M5 12H19M11 7H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" width="1.05em" height="1.05em" fill="none" aria-hidden="true" focusable="false">
      <path d="M7 7l10 10M17 7 7 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

/** Open panel size; the pill grows to exactly this. */
const PANEL_SIZE = 'w-[min(30rem,90vw)] h-[min(36rem,calc(100svh-3rem))]'

/** Delay for the nth item so links rise in one after another while the panel is still opening. */
const stagger = (index: number, open: boolean) => ({ transitionDelay: open ? `${160 + index * 40}ms` : '0ms' })

const reveal = (open: boolean) =>
  `transition-[opacity,translate] motion-reduce:transition-none ${
    open ? 'translate-y-0 opacity-100 duration-500 ease-out' : 'translate-y-2 opacity-0 duration-150 ease-in'
  }`

/**
 * The panel is always laid out at full size; a rounded clip shows only the pill in
 * the top corner and opens out to the whole panel. Animating the clip only repaints,
 * so nothing is laid out again on each frame.
 */
const panelClip = (open: boolean): CSSProperties => ({
  /* One radius (half the pill's height) for the pill and the open panel, so every corner matches. */
  clipPath: open
    ? 'inset(0 0 0 0 round 1.5rem)'
    : 'inset(0 0 calc(100% - 3rem) calc(100% - 6.5rem) round 1.5rem)',
  /* Closed, the panel itself is the black pill; it turns white as it opens. */
  backgroundColor: open ? 'var(--color-paper)' : 'var(--color-ink-950)',
  borderColor: open ? 'var(--color-ink-100)' : 'transparent',
  transition: open
    ? 'clip-path 620ms cubic-bezier(0.22, 1, 0.36, 1), background-color 260ms ease-out, border-color 260ms ease-out'
    : 'clip-path 420ms cubic-bezier(0.65, 0, 0.35, 1) 60ms, background-color 300ms ease-in 200ms, border-color 200ms ease-in 200ms',
})

/**
 * One black shape, fixed to the top right. Closed, it is the "Menu" pill; opened,
 * the clip around that pill widens into the rounded nav panel, and the links fade
 * up as it opens.
 */
export default function Menu() {
  const { t, i18n } = useTranslation()
  /* On the landing page the pill is centred on the same line as the big title; elsewhere it sits level with the header. */
  const onLanding = useLocation().pathname === '/'
  const { session } = useAuth()
  const role = session?.role
  const secondary = secondaryLinks(role)
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const close = () => setOpen(false)

  /**
   * Menu links close the menu and hand over to the teal-dot page transition.
   * Ctrl/Cmd/Shift or middle clicks keep their normal behaviour (new tab or window).
   */
  const go = (to: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    close()
    transitionTo(to)
  }
  const [pendingLang, setPendingLang] = useState<string | null>(null)
  /** The language pill slides as soon as an option is pressed, before the text finishes swapping. */
  const urdu = (pendingLang ?? i18n.language) === 'ur'
  const firstLinkRef = useRef<HTMLAnchorElement>(null)

  const switchingRef = useRef(false)

  /**
   * When the menu opens (the switch is inside it), get Urdu ready in the
   * background: download the font, then lay out the Urdu menu and hero text once
   * in an invisible element. Nastaliq's first layout is slow, and doing it here,
   * while the browser is idle, means the real switch doesn't hitch.
   */
  const warmedRef = useRef(false)
  useEffect(() => {
    if (!open || warmedRef.current || i18n.language === 'ur') return
    warmedRef.current = true
    void loadUrdu().then(() => {
    const ur = i18n.getFixedT('ur')
    const extra = secondaryLinks(role)
    const sample = [
      ...MAIN.map(link => `${ur(`nav.${link.key}`)} ${ur(`menu.hints.${link.key}`)}`),
      ...extra.links.map(link => ur(`nav.${link.key}`)),
      ur(extra.heading), ur('auth.account'), ur('menu.call'), ur('menu.login'), ur('menu.close'), ur('menu.open'),
      ur('hero.taglineTop'), ur('hero.taglineBottom'),
    ].join(' ')
    void loadUrduFontCss()
      .then(() => document.fonts?.load(URDU_FONT, sample))
      .then(() => whenIdle(() => {
        const probe = document.createElement('div')
        probe.setAttribute('aria-hidden', 'true')
        probe.lang = 'ur'
        probe.dir = 'rtl'
        probe.textContent = sample
        probe.style.cssText = 'position:fixed;left:-9999px;top:0;visibility:hidden;font-family:"Noto Nastaliq Urdu";font-size:2rem;width:40rem'
        document.body.append(probe)
        void probe.offsetHeight
        setTimeout(() => probe.remove(), 3000)
      }))
      .catch(() => {})
    }, () => { warmedRef.current = false })
  }, [open, i18n, role])

  /**
   * Switches language without freezing anything: the text marked
   * data-lang-fade fades out, the language (and direction) swaps while it is
   * invisible, then it fades back in. The terrain and menu keep animating.
   */
  const switchLanguage = async (lang: string) => {
    if (lang === i18n.language || switchingRef.current) return
    switchingRef.current = true
    setPendingLang(lang)
    const root = document.documentElement
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const font = lang === 'ur' ? loadUrduFontCss().then(() => document.fonts?.load(URDU_FONT, 'اردو')).catch(() => []) : undefined
    try {
      if (!reduce) {
        root.classList.add('lang-out')
        await Promise.all([wait(180), Promise.race([font, wait(700)])])
      }
      if (lang === 'ur') await loadUrdu()
      await i18n.changeLanguage(lang)
    } finally {
      /* Fade back in on the next painted frame; the timer is a fallback for throttled background tabs. */
      const fadeIn = () => root.classList.remove('lang-out')
      requestAnimationFrame(() => requestAnimationFrame(fadeIn))
      setTimeout(fadeIn, 120)
      switchingRef.current = false
      setPendingLang(null)
    }
  }

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    const focusTimer = window.setTimeout(() => firstLinkRef.current?.focus({ preventScroll: true }), 250)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.clearTimeout(focusTimer)
    }
  }, [open])

  return (
    <>
      <div
        aria-hidden="true"
        data-topography-ignore
        onClick={() => setOpen(false)}
        className={`fixed inset-0 z-40 bg-ink-950/10 transition-opacity duration-500 motion-reduce:transition-none ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      />

      <div
        data-topography-ignore
        className={`fixed top-6 right-[5vw] z-50 ${onLanding ? '' : 'themed'}`}
        style={onLanding ? { top: 'calc(var(--hero-line) - 1.5rem)' } : undefined}
      >
        <div
          className={`absolute top-0 right-0 ${PANEL_SIZE} overflow-hidden rounded-[1.5rem] border text-ink-950 will-change-[clip-path] motion-reduce:transition-none!`}
          style={panelClip(open)}
        >
          <nav
            id={panelId}
            aria-label="Main"
            inert={!open}
            className={`absolute top-0 right-0 flex ${PANEL_SIZE} flex-col px-7 pt-[4.5rem] pb-6`}
          >
            <ul data-lang-fade className="flex flex-col">
              {MAIN.map((link, index) => (
                <li key={link.href} className={`border-b border-ink-100 ${reveal(open)}`} style={stagger(index, open)}>
                  <Link
                    ref={index === 0 ? firstLinkRef : undefined}
                    to={link.href}
                    onClick={go(link.href)}
                    className="group flex items-center gap-4 rounded-lg py-3 outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                  >
                    <span className="flex-1 font-display text-[clamp(1.6rem,3.4vw,2.1rem)] leading-tight font-medium tracking-[-0.01em] transition-colors duration-200 group-hover:text-teal-700 group-focus-visible:text-teal-700 ur:text-[clamp(1.4rem,3vw,1.8rem)] ur:leading-[1.9]">
                      {t(`nav.${link.key}`)}
                    </span>
                    <span className="hidden text-sm text-ink-400 transition-colors duration-200 group-hover:text-ink-600 sm:block">
                      {t(`menu.hints.${link.key}`)}
                    </span>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 20 20"
                      className="size-4 shrink-0 text-ink-400 transition-[color,translate] duration-200 group-hover:translate-x-0.5 group-hover:text-teal-700 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
                    >
                      <path d="M4 10h11m-4-4.5L15.5 10 11 14.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </Link>
                </li>
              ))}
            </ul>

            <div data-lang-fade className={`mt-5 ${reveal(open)}`} style={stagger(MAIN.length, open)}>
              <p className="text-sm text-ink-400">{t(secondary.heading)}</p>
              <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
                {secondary.links.map(link => (
                  <li key={link.href}>
                    <Link
                      to={link.href}
                      onClick={go(link.href)}
                      className="rounded text-base font-medium text-ink-600 outline-none transition-colors hover:text-ink-950 focus-visible:ring-2 focus-visible:ring-teal-600"
                    >
                      {t(`nav.${link.key}`)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div
              dir="ltr"
              className={`mt-auto flex flex-nowrap items-center gap-3 whitespace-nowrap ${reveal(open)}`}
              style={stagger(MAIN.length + 1, open)}
            >
              <a
                href="tel:1122"
                className="flex h-11 items-center gap-2 rounded-full bg-ink-950 px-5 text-sm font-semibold text-paper outline-none transition-colors hover:bg-ink-800 focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
              >
                <svg viewBox="0 0 20 20" className="size-4" aria-hidden="true">
                  <path
                    d="M4.2 3.2h2.7c.4 0 .8.3.9.7l.7 2.6c.1.4 0 .8-.3 1L6.9 8.8a11.3 11.3 0 0 0 4.3 4.3l1.3-1.3c.3-.3.7-.4 1-.3l2.6.7c.4.1.7.5.7.9v2.7c0 .5-.4.9-.9.9A13.8 13.8 0 0 1 3.3 4.1c0-.5.4-.9.9-.9Z"
                    fill="currentColor"
                  />
                </svg>
                <span data-lang-fade>{t('menu.call')}</span>
              </a>
              <Link
                to="/login"
                onClick={go('/login')}
                className="flex h-11 items-center rounded-full border border-ink-100 px-5 text-sm font-semibold outline-none transition-colors hover:border-ink-200 hover:bg-ink-50 focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <span data-lang-fade>{t(session ? 'auth.account' : 'menu.login')}</span>
              </Link>
              <div
                role="group"
                aria-label={t('menu.language')}
                className="relative ms-auto grid h-11 w-[7.5rem] shrink-0 grid-cols-2 rounded-full bg-ink-50 p-1 text-sm font-semibold"
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-paper shadow-[0_1px_3px_rgb(15_23_42/.15)] transition-transform duration-300 ease-out motion-reduce:transition-none ${
                    urdu ? 'translate-x-full' : 'translate-x-0'
                  }`}
                />
                {[
                  { lang: 'en', label: 'EN', active: !urdu },
                  { lang: 'ur', label: 'اردو', active: urdu },
                ].map(option => (
                  <button
                    key={option.lang}
                    type="button"
                    lang={option.lang}
                    aria-pressed={option.active}
                    onClick={() => void switchLanguage(option.lang).catch(() => {})}
                    className={`relative rounded-full leading-none outline-none transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-teal-600 ${
                      option.active ? 'text-ink-950' : 'text-ink-400 hover:text-ink-950'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </nav>

          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen(value => !value)}
            className={`absolute top-0 right-0 flex h-12 w-[6.5rem] items-center justify-center rounded-full text-[0.95rem] font-semibold outline-none transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-inset ${
              open ? 'text-ink-600 hover:text-ink-950' : 'text-paper hover:bg-ink-800'
            }`}
          >
            <span className="flex items-center gap-1.5">
              {open ? <CloseIcon /> : <MenuIcon />}
              <span data-lang-fade>{open ? t('menu.close') : t('menu.open')}</span>
            </span>
          </button>
        </div>
      </div>
    </>
  )
}
