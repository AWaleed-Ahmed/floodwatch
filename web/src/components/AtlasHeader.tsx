import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink } from 'react-router'
import { useAuth } from '../api/session'
import { openAuthModal } from '../hooks/useAuthModal'
import { openVolunteerModal } from '../hooks/useVolunteerModal'
import { useHeaderWeather } from '../hooks/useHeaderWeather'
import { useSelectedArea } from '../hooks/useSelectedArea'
import { prepareLanguage, switchLanguage } from '../lib/language'
import { locate, useUserLocation } from '../lib/location'
import { CityAreaPicker } from './AreaPicker'
import { WeatherIcon } from './WeatherIcon'
import { Wordmark } from './Wordmark'

const publicLinks = ['dashboard', 'risk', 'shelters', 'safety']

/** Extra links for the signed-in role. */
function roleLinks(role: string | undefined): { community: string[]; staff: string[] } {
  if (role === 'ADMIN') return { community: [], staff: ['alerts', 'incidents', 'relief', 'admin'] }
  if (role === 'RESPONDER') return { community: [], staff: ['my-cases', 'incidents', 'relief'] }
  if (role === 'COORDINATOR') return { community: [], staff: ['incidents', 'relief'] }
  if (role === 'RESIDENT') return { community: ['request-help', 'alerts'], staff: [] }
  return { community: [], staff: [] }
}

function NavIcon({ name }: { name: string }) {
  const common = { viewBox: '0 0 24 24', width: 21, height: 21, 'aria-hidden': true as const, fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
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
  if (name === 'my-cases') {
    return <svg {...common}><path d="M12 21s7-6.2 7-11.2A7 7 0 0 0 5 9.8c0 5 7 11.2 7 11.2Z" /><path d="m9.3 9.9 1.9 1.9 3.5-3.6" /></svg>
  }
  if (name === 'incidents') {
    return <svg {...common}><path d="M9 4h6l1 2h3v14H5V6h3l1-2Z" /><path d="M9 12h6M9 16h4" /></svg>
  }
  if (name === 'relief') {
    return <svg {...common}><path d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5v-7Z" /><path d="M4 8.5 12 13l8-4.5M12 13v7" /></svg>
  }
  return <svg {...common}><path d="M4 7h10M18 7h2M4 17h4M12 17h8M14 5v4M8 15v4" /></svg>
}

function TopLocationPill() {
  const { t } = useTranslation()
  const { areas, areaId, setAreaId } = useSelectedArea()
  const location = useUserLocation()

  return (
    <div className="fw-location-pill" data-state={location.status}>
      <button
        type="button"
        className="fw-location-pin-btn"
        title={t('location.chipTitle')}
        aria-label={t('location.chipTitle')}
        onClick={locate}
      >
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
          <path d="M10 18s6-5.6 6-10A6 6 0 0 0 4 8c0 4.4 6 10 6 10Z" fill="currentColor" />
          <circle cx="10" cy="8" r="2.3" fill="#ffffff" />
        </svg>
      </button>
      {areas.length > 0 ? (
        <CityAreaPicker
          areas={areas}
          areaId={areaId}
          onChange={setAreaId}
          className="fw-header-city-area-picker"
          hideLabels
        />
      ) : (
        <span className="fw-location-fallback">
          {location.status === 'idle' || location.status === 'locating' ? t('location.chipLocating') : t('atlas.region')}
        </span>
      )}
    </div>
  )
}

/**
 * Persistent app chrome for all inner pages: one sticky top bar. The first row holds the
 * FloodWatch wordmark, city and area selectors, live weather, language, Call 1122 and account; the
 * second row holds the page links, which fold into a dropdown on small screens.
 */
export function AtlasHeader({ teamCases = 0 }: { teamCases?: number }) {
  const { t, i18n } = useTranslation()
  const { session } = useAuth()
  const { areaId } = useSelectedArea()
  const headerWeather = useHeaderWeather(areaId)
  const [menuOpen, setMenuOpen] = useState(false)

  const { community, staff } = roleLinks(session?.role)
  const number = new Intl.NumberFormat(i18n.language === 'ur' ? 'ur-PK' : 'en-PK')
  const nextLang = i18n.language === 'ur' ? 'en' : 'ur'
  const link = (key: string) => (
    <NavLink key={key} to={'/' + key} className="fw-nav-link" onClick={() => setMenuOpen(false)}>
      <NavIcon name={key} />
      <span>{t('nav.' + key)}</span>
      {key === 'my-cases' && teamCases > 0 && (
        <span className="fw-nav-count" aria-label={t('myCases.activeCount', { count: teamCases })}>{number.format(teamCases)}</span>
      )}
    </NavLink>
  )

  return (
    <>
      {menuOpen && (
        <button
          type="button"
          className="fw-nav-backdrop"
          aria-label={t('menu.close')}
          onClick={() => setMenuOpen(false)}
        />
      )}

      <header className="fw-topbar">
        <a className="atlas-skip" href="#atlas-main">{t('atlas.skip')}</a>
        <div className="fw-topbar-shell">
          <div className="fw-topbar-inner">
            <div className="fw-topbar-left">
              <button
                type="button"
                className="fw-menu-toggle"
                aria-label={t(menuOpen ? 'menu.close' : 'menu.open')}
                aria-expanded={menuOpen}
                aria-controls="fw-nav"
                onClick={() => setMenuOpen((open) => !open)}
              >
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                  {menuOpen
                    ? <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    : <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}
                </svg>
              </button>
              <Link to="/" className="fw-brand" dir="ltr" lang="en" onClick={() => setMenuOpen(false)}>
                <Wordmark className="fw-brand-word" />
              </Link>
            </div>
          </div>

          <TopLocationPill />

          <div className="fw-topbar-tools">
            {headerWeather && (
              <>
                <div className="fw-topbar-weather" aria-label={t('home.currentConditions')}>
                  <WeatherIcon kind={headerWeather.icon} size={32} />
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
              onPointerEnter={() => void prepareLanguage(nextLang).catch(() => undefined)}
              onFocus={() => void prepareLanguage(nextLang).catch(() => undefined)}
              onClick={() => void switchLanguage(nextLang)}
            >
              {nextLang === 'ur' ? 'اردو' : 'English'}
            </button>

            <a href="tel:1122" className="fw-call-btn">
              <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
                <path
                  d="M4.2 3.2h2.7c.4 0 .8.3.9.7l.7 2.6c.1.4 0 .8-.3 1L6.9 8.8a11.3 11.3 0 0 0 4.3 4.3l1.3-1.3c.3-.3.7-.4 1-.3l2.6.7c.4.1.7.5.7.9v2.7c0 .5-.4.9-.9.9A13.8 13.8 0 0 1 3.3 4.1c0-.5.4-.9.9-.9Z"
                  fill="currentColor"
                />
              </svg>
              <span className="fw-call-label">{t('menu.call')}</span>
              <span className="fw-call-short" aria-hidden="true">1122</span>
            </a>

            <button
              type="button"
              className="fw-account-link"
              onClick={() => {
                setMenuOpen(false)
                openAuthModal()
              }}
            >
              <svg viewBox="0 0 20 20" width="19" height="19" aria-hidden="true">
                <circle cx="10" cy="6.8" r="3.2" fill="currentColor" />
                <path d="M4.2 16.5c.6-2.7 3-4.3 5.8-4.3s5.2 1.6 5.8 4.3" fill="currentColor" />
              </svg>
              <span>{t(session ? 'auth.account' : 'menu.login')}</span>
            </button>
          </div>

        <nav id="fw-nav" className="fw-nav" data-open={menuOpen ? 'true' : undefined} aria-label={t('atlas.primaryNav')}>
          <div className="fw-nav-inner">
            {[...publicLinks, ...community].map(link)}
            {session?.role === 'RESIDENT' && (
              <button
                type="button"
                className="fw-nav-link"
                onClick={() => {
                  setMenuOpen(false)
                  openVolunteerModal()
                }}
              >
                <NavIcon name="safety" />
                <span>{t('relief.registerVolunteer')}</span>
              </button>
            )}
            {staff.length > 0 && (
              <>
                <span className="fw-nav-divider" role="separator" aria-label={t('menu.staff')} />
                {staff.map(link)}
              </>
            )}
          </div>
        </nav>
        </div>
      </header>
    </>
  )
}
