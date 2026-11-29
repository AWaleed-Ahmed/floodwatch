import { useEffect, useId, useRef, useState, type MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink, useLocation } from 'react-router'
import { useAuth } from '../../api/session'

const PUBLIC_LINKS = ['dashboard', 'risk', 'shelters', 'safety']
const STAFF_LINKS = ['alerts', 'incidents', 'relief']

export default function Menu() {
  const { t, i18n } = useTranslation()
  const { session } = useAuth()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const toggleRef = useRef<HTMLButtonElement>(null)
  const firstLinkRef = useRef<HTMLAnchorElement>(null)
  const close = () => setOpen(false)

  function followLink(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    close()
    if (event.currentTarget.pathname === location.pathname) toggleRef.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    firstLinkRef.current?.focus({ preventScroll: true })
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setOpen(false)
      toggleRef.current?.focus({ preventScroll: true })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      {open && <div aria-hidden="true" data-topography-ignore onClick={close} className="fixed inset-0 z-40" />}
      <div data-topography-ignore className="fixed top-6 right-[5vw] z-50">
        <button
          ref={toggleRef}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
          className="ms-auto flex h-12 w-[6.5rem] items-center justify-center rounded-full bg-ink-950 text-[0.95rem] font-semibold text-paper outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-inset"
        >
          {open ? t('menu.close') : t('menu.open')}
        </button>
        <nav
          id={panelId}
          aria-label={t('menu.open')}
          hidden={!open}
          className="menu-panel absolute top-14 right-0 max-h-[calc(100dvh-6rem)] w-[min(30rem,90vw)] overflow-y-auto rounded-3xl bg-ink-950 p-4 text-paper shadow-lg sm:p-6"
        >
          <ul>
            {PUBLIC_LINKS.map((key, index) => (
              <li key={key}>
                <NavLink
                  ref={index === 0 ? firstLinkRef : undefined}
                  to={'/' + key}
                  onClick={followLink}
                  className="flex min-h-11 items-baseline justify-between gap-3 rounded-lg px-2 py-2 outline-none hover:bg-paper/10 aria-[current=page]:bg-paper/10 focus-visible:ring-2 focus-visible:ring-teal-500"
                >
                  <span className="font-display text-2xl ur:leading-[1.8]">{t(`nav.${key}`)}</span>
                  <span className="hidden text-sm text-ink-200 sm:block">{t(`menu.hints.${key}`)}</span>
                </NavLink>
              </li>
            ))}
          </ul>
          <div className="mt-3 border-t border-paper/20 pt-3">
            <p className="px-2 text-xs font-medium uppercase text-ink-400">{t('menu.staff')}</p>
            <ul className="mt-1 flex flex-wrap gap-x-1">
              {STAFF_LINKS.map(key => (
                <li key={key}>
                  <NavLink
                    to={'/' + key}
                    onClick={followLink}
                    className="flex min-h-11 items-center rounded-lg px-2 text-ink-200 outline-none hover:bg-paper/10 aria-[current=page]:bg-paper/10 focus-visible:ring-2 focus-visible:ring-teal-500"
                  >
                    {t(`nav.${key}`)}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-paper/20 pt-3">
            <a href="tel:1122" className="flex min-h-11 items-center rounded-full bg-teal-400 px-4 text-sm font-semibold text-ink-950 focus-visible:ring-2 focus-visible:ring-paper">
              {t('menu.call')}
            </a>
            <NavLink to="/login" onClick={followLink} className="flex min-h-11 items-center rounded-full border border-paper/30 px-4 text-sm font-semibold hover:bg-paper/10 focus-visible:ring-2 focus-visible:ring-teal-500">
              {t(session ? 'auth.account' : 'menu.login')}
            </NavLink>
            <div role="group" aria-label={t('menu.language')} dir="ltr" className="inline-flex rounded-full border border-paper/30">
              {[{ lang: 'en', label: 'EN' }, { lang: 'ur', label: 'اردو' }].map(({ lang, label }) => (
                <button
                  key={lang}
                  type="button"
                  lang={lang}
                  aria-pressed={i18n.language === lang}
                  onClick={() => void i18n.changeLanguage(lang)}
                  className="min-h-11 min-w-11 rounded-full px-2 text-sm font-semibold aria-pressed:bg-paper aria-pressed:text-ink-950 focus-visible:ring-2 focus-visible:ring-teal-500"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </nav>
      </div>
    </>
  )
}
