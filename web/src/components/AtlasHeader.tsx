import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink } from 'react-router'
import { areaLabel } from '../api/areaLabel'
import { useAuth } from '../api/session'
import { useHeaderWeather } from '../hooks/useHeaderWeather'
import { useSelectedArea } from '../hooks/useSelectedArea'
import { locate, useUserLocation } from '../lib/location'
import { SelectChevron } from './AreaPicker'
import { WeatherIcon } from './WeatherIcon'

const publicLinks = ['dashboard', 'risk', 'shelters', 'safety']

/** Extra links for the signed-in role (signed-out visitors can still ask for help). */
function roleLinks(role: string | undefined): { community: string[]; staff: string[] } {
  if (role === 'ADMIN') return { community: [], staff: ['alerts', 'incidents', 'relief', 'admin'] }
  if (role === 'RESPONDER' || role === 'COORDINATOR') return { community: [], staff: ['incidents', 'relief'] }
  if (role === 'RESIDENT') return { community: ['request-help', 'alerts'], staff: [] }
  return { community: ['request-help'], staff: [] }
}

function NavIcon({ name }: { name: string }) {
  const common = { viewBox: '0 0 24 24', width: 18, height: 18, 'aria-hidden': true as const, fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  if (name === 'dashboard') {
    return <svg {...common}><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1v-9.5Z" fill="currentColor" stroke="none" /></svg>
  }
  if (name === 'risk') {
    return <svg {...common}><path d="M12 3.2S6 9.8 6 14a6 6 0 0 0 12 0c0-4.2-6-10.8-6-10.8Z" fill="currentColor" stroke="none" /></svg>
  }
  if (name === 'shelters') {
    return <svg {...common}><path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9Z" /><path d="M9 21v-6h6v6" /></svg>
  }
  if (name === 'safety') {
    return <svg {...common}><path d="M12 3 5 6v5.5c0 4.6 3 8.3 7 9.8 4-1.5 7-5.2 7-9.8V6l-7-3Z" /><path d="M12 8.5v5M9.5 11h5" /></svg>
  }
  if (name === 'request-help') {
    return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M9.6 9.4a2.5 2.5 0 0 1 4.7 1c0 1.6-2.3 2.1-2.3 3.4" /><circle cx="12" cy="17" r=".8" fill="currentColor" stroke="none" /></svg>
  }
  if (name === 'alerts') {
    return <svg {...common}><path d="M6 16v-5a6 6 0 1 1 12 0v5l2 2H4l2-2Z" /><path d="M10 20a2 2 0 0 0 4 0" /></svg>
  }
  if (name === 'incidents') {
    return <svg {...common}><path d="M9 4h6l1 2h3v14H5V6h3l1-2Z" /><path d="M9 12h6M9 16h4" /></svg>
  }
  if (name === 'relief') {
    return <svg {...common}><path d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5v-7Z" /><path d="M4 8.5 12 13l8-4.5M12 13v7" /></svg>
  }
  return <svg {...common}><path d="M4 7h10M18 7h2M4 17h4M12 17h8M14 5v4M8 15v4" /></svg>
}

function BrandMark() {
  return (
    <svg viewBox="0 0 40 40" width="38" height="38" aria-hidden="true" className="fw-brand-mark">
      <circle cx="20" cy="20" r="19" fill="#123057" stroke="#2d66a8" strokeWidth="1.2" />
      <path d="M7 18c3.2-2.6 6.8-2.6 10 0s6.8 2.6 10 0c2.1-1.7 4.2-2.2 6-1.6" fill="none" stroke="#67c3ff" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M6 24c3.4-2.8 7-2.8 10.4 0s7 2.8 10.4 0c2.2-1.8 4.4-2.3 6.2-1.6" fill="none" stroke="#bfe6ff" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M9 29.5c2.8-1.9 5.8-1.9 8.6 0s5.8 1.9 8.6 0c1.8-1.2 3.5-1.6 4.8-1.2" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity=".85" />
    </svg>
  )
}

function TopLocationPill() {
  const { t } = useTranslation()
  const { areas, areaId, setAreaId } = useSelectedArea()
  const location = useUserLocation()
  const active = areas.find((a) => a.id === areaId) ?? areas[0]

  return (
    <div className="fw-location-pill" data-state={location.status}>
      <button
        type="button"
        className="fw-location-pin-btn"
        title={t('location.chipTitle')}
        aria-label={t('location.chipTitle')}
        onClick={locate}
      >
        <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
          <path d="M10 18s6-5.6 6-10A6 6 0 0 0 4 8c0 4.4 6 10 6 10Z" fill="currentColor" />
          <circle cx="10" cy="8" r="2.3" fill="#ffffff" />
        </svg>
      </button>
      {areas.length > 0 ? (
        <label className="fw-location-select-wrap">
          <span className="sr-only">{t('common.area')}</span>
          <select
            aria-label={t('common.area')}
            value={active?.id ?? ''}
            onChange={(e) => setAreaId(e.target.value)}
          >
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {t('home.place', { sector: areaLabel(a, t) })}
              </option>
            ))}
          </select>
          <SelectChevron />
        </label>
      ) : (
        <span className="fw-location-fallback">
          {location.status === 'idle' || location.status === 'locating' ? t('location.chipLocating') : t('atlas.region')}
        </span>
      )}
    </div>
  )
}

/**
 * Persistent app chrome for all inner pages: dark-navy left sidebar with primary navigation and
 * Stay Safe card, plus the sticky top utility bar with sector selector, live weather, Call 1122 and account.
 */
export function AtlasHeader() {
  const { t, i18n } = useTranslation()
  const { session } = useAuth()
  const { areaId } = useSelectedArea()
  const headerWeather = useHeaderWeather(areaId)
  const [menuOpen, setMenuOpen] = useState(false)

  const { community, staff } = roleLinks(session?.role)
  const nextLang = i18n.language === 'ur' ? 'en' : 'ur'
  const link = (key: string) => (
    <NavLink key={key} to={'/' + key} onClick={() => setMenuOpen(false)}>
      <NavIcon name={key} />
      <span>{t('nav.' + key)}</span>
    </NavLink>
  )

  return (
    <>
      {menuOpen && (
        <button
          type="button"
          className="fw-sidebar-backdrop"
          aria-label={t('menu.close')}
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside className="fw-sidebar" data-open={menuOpen ? 'true' : undefined}>
        <div className="fw-sidebar-top">
          <Link to="/" className="fw-sidebar-brand" dir="ltr" onClick={() => setMenuOpen(false)}>
            <BrandMark />
            <span>FloodWatch</span>
          </Link>
          <button
            type="button"
            className="fw-sidebar-close"
            aria-label={t('menu.close')}
            onClick={() => setMenuOpen(false)}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <nav className="fw-sidebar-nav" aria-label={t('atlas.primaryNav')}>
          {[...publicLinks, ...community].map(link)}
          {staff.length > 0 && (
            <>
              <span className="fw-sidebar-divider" role="separator" aria-label={t('menu.staff')} />
              {staff.map(link)}
            </>
          )}
        </nav>

        <div className="fw-sidebar-bottom">
          <div className="fw-stay-safe">
            <div className="fw-stay-safe-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20">
                <path d="M12 2.5 4.5 5.8v5.7c0 4.9 3.2 9.1 7.5 10.5 4.3-1.4 7.5-5.6 7.5-10.5V5.8L12 2.5Z" fill="#22a559" />
                <path d="m9 12.2 2 2 4.2-4.4" fill="none" stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <strong>{t('home.staySafeTitle')}</strong>
            <p>{t('home.staySafeNote')}</p>
          </div>
          <svg className="fw-sidebar-skyline" viewBox="0 0 240 60" preserveAspectRatio="none" aria-hidden="true">
            <path
              d="M0 44 Q40 32 80 40 T160 36 T240 42 L240 60 L0 60 Z"
              fill="#122b4d"
            />
            <path
              d="M0 50 Q55 38 110 47 T240 44 L240 60 L0 60 Z"
              fill="#0b1f3a"
            />
          </svg>
        </div>
      </aside>

      <header className="fw-topbar">
        <a className="atlas-skip" href="#atlas-main">{t('atlas.skip')}</a>
        <div className="fw-topbar-inner">
          <div className="fw-topbar-left">
            <button
              type="button"
              className="fw-menu-toggle"
              aria-label={t('menu.open')}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
            <TopLocationPill />
          </div>

          <div className="fw-topbar-tools">
            {headerWeather && (
              <>
                <div className="fw-topbar-weather" aria-label={t('home.currentConditions')}>
                  <WeatherIcon kind={headerWeather.icon} size={26} />
                  <div>
                    <strong>
                      {headerWeather.temperatureC !== null ? `${Math.round(headerWeather.temperatureC)}°C` : '–'}
                    </strong>
                    <span>{t('home.weather.' + headerWeather.conditionKey)}</span>
                  </div>
                </div>
                <span className="fw-topbar-sep" aria-hidden="true" />
              </>
            )}

            <button
              type="button"
              className="fw-lang-btn"
              lang={nextLang}
              onClick={() => void i18n.changeLanguage(nextLang)}
            >
              {nextLang === 'ur' ? 'اردو' : 'English'}
            </button>

            <a href="tel:1122" className="fw-call-btn">
              <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
                <path
                  d="M4.2 3.2h2.7c.4 0 .8.3.9.7l.7 2.6c.1.4 0 .8-.3 1L6.9 8.8a11.3 11.3 0 0 0 4.3 4.3l1.3-1.3c.3-.3.7-.4 1-.3l2.6.7c.4.1.7.5.7.9v2.7c0 .5-.4.9-.9.9A13.8 13.8 0 0 1 3.3 4.1c0-.5.4-.9.9-.9Z"
                  fill="currentColor"
                />
              </svg>
              <span>{t('menu.call')}</span>
            </a>

            <NavLink to="/login" className="fw-account-link">
              <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
                <circle cx="10" cy="6.8" r="3.2" fill="currentColor" />
                <path d="M4.2 16.5c.6-2.7 3-4.3 5.8-4.3s5.2 1.6 5.8 4.3" fill="currentColor" />
              </svg>
              <span>{t(session ? 'auth.account' : 'menu.login')}</span>
            </NavLink>
          </div>
        </div>
      </header>
    </>
  )
}
