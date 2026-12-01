import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, useLocation } from 'react-router'
import { useAuth } from '../api/session'
import { AtlasArrow } from './AtlasUtility'

const publicLinks = ['dashboard', 'risk', 'shelters', 'safety']
const staffLinks = ['incidents', 'relief']

export function AtlasHeader() {
  const { t, i18n } = useTranslation()
  const { session } = useAuth()
  const location = useLocation()
  const [openAt, setOpenAt] = useState<typeof location | null>(null)
  const open = openAt === location
  const toggle = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLElement>(null)

  const dismiss = useCallback(() => {
    setOpenAt(null)
    toggle.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    if (!open) return
    menu.current?.querySelector('a')?.focus({ preventScroll: true })
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      dismiss()
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [open, dismiss])

  const links = (items: string[]) => items.map((key) => (
    <NavLink key={key} to={'/' + key} onClick={() => { if (open) dismiss() }}><span>{t('nav.' + key)}</span></NavLink>
  ))
  const panelLinks = (items: string[]) => items.map((key, index) => (
    <li key={key} style={{ '--atlas-link-index': index } as CSSProperties}>
      <NavLink to={'/' + key} onClick={dismiss}>
        <span>{t('nav.' + key)}</span>
        <AtlasArrow />
      </NavLink>
    </li>
  ))
  const account = t(session ? 'auth.account' : 'menu.login')
  const nextLang = i18n.language === 'ur' ? 'en' : 'ur'
  const role = session?.role
  const communityLinks = role === 'RESIDENT' ? [...publicLinks, 'request-help', 'alerts']
    : role ? publicLinks : [...publicLinks, 'request-help']
  const visibleStaffLinks = role === 'ADMIN' ? ['alerts', ...staffLinks, 'admin']
    : role === 'RESPONDER' || role === 'COORDINATOR' ? staffLinks : []

  return (
    <header className="atlas-header" data-menu-open={open} onBlur={(event) => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpenAt(null)
    }}>
      <a className="atlas-skip" href="#atlas-main">{t('atlas.skip')}</a>
      <div className="atlas-menu-backdrop" aria-hidden="true" onClick={dismiss} />
      <div className="atlas-wrap atlas-header-row">
        <Link to="/" className="atlas-brand" dir="ltr">
          <svg viewBox="0 0 30 30" width="30" height="30" aria-hidden="true" fill="none">
            <rect width="30" height="30" fill="currentColor" />
            <path d="M9 5v7l6 6v7m6-20v7l-6 6m-6-3v10m12-10v10" stroke="var(--atlas-paper)" strokeWidth="1.5" />
          </svg>
          <span>FloodWatch</span>
        </Link>
        <nav className="atlas-main-nav" aria-label={t('atlas.primaryNav')}>{links(publicLinks)}</nav>
        <div className="atlas-header-tools">
          <button type="button" className="atlas-language" lang={nextLang} onClick={() => void i18n.changeLanguage(nextLang)}>
            {nextLang === 'ur' ? 'اردو' : 'English'}
          </button>
          <Link to="/login" className="atlas-account">{account}</Link>
          <button type="button" ref={toggle} className="atlas-menu-toggle" aria-expanded={open} aria-controls="atlas-menu" aria-label={t(open ? 'menu.close' : 'menu.open')} onClick={() => {
            if (open) dismiss()
            else setOpenAt(location)
          }}>
            <span className="atlas-menu-lines" aria-hidden="true"><i /><i /></span>
            <span className="atlas-menu-labels" aria-hidden="true"><span>{t('menu.open')}</span><span>{t('menu.close')}</span></span>
          </button>
        </div>
        <div className="atlas-menu" inert={!open}>
          <nav id="atlas-menu" ref={menu} className="atlas-menu-inner" aria-label={t('atlas.moreNav')}>
            <ul className="atlas-menu-public">{panelLinks(communityLinks)}</ul>
            <div className="atlas-menu-secondary">
              {visibleStaffLinks.length > 0 && <>
                <p className="atlas-eyebrow">{t('menu.staff')}</p>
                <ul>{panelLinks(visibleStaffLinks)}</ul>
              </>}
              <div className="atlas-menu-actions">
                <NavLink to="/login" onClick={dismiss}>{account}<AtlasArrow /></NavLink>
                <a href="tel:1122" onClick={dismiss}>{t('menu.call')}<AtlasArrow diagonal /></a>
              </div>
            </div>
          </nav>
        </div>
      </div>
    </header>
  )
}
