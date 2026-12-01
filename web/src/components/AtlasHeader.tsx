import { useTranslation } from 'react-i18next'
import { Link, NavLink } from 'react-router'
import { useAuth } from '../api/session'

const publicLinks = ['dashboard', 'risk', 'shelters', 'safety']

/** Extra links for the signed-in role (signed-out visitors can still ask for help). */
function roleLinks(role: string | undefined): { community: string[]; staff: string[] } {
  if (role === 'ADMIN') return { community: [], staff: ['alerts', 'incidents', 'relief', 'admin'] }
  if (role === 'RESPONDER' || role === 'COORDINATOR') return { community: [], staff: ['incidents', 'relief'] }
  if (role === 'RESIDENT') return { community: ['request-help', 'alerts'], staff: [] }
  return { community: ['request-help'], staff: [] }
}

/** Top bar of every inner page: brand, the page links for the current role, then language, Call 1122 and account. */
export function AtlasHeader() {
  const { t, i18n } = useTranslation()
  const { session } = useAuth()
  const { community, staff } = roleLinks(session?.role)
  const nextLang = i18n.language === 'ur' ? 'en' : 'ur'
  const link = (key: string) => (
    <NavLink key={key} to={'/' + key}><span>{t('nav.' + key)}</span></NavLink>
  )

  return (
    <header className="atlas-header">
      <a className="atlas-skip" href="#atlas-main">{t('atlas.skip')}</a>
      <div className="atlas-wrap atlas-header-row">
        <Link to="/" className="atlas-brand" dir="ltr">
          FloodWatch<span className="atlas-brand-dot" aria-hidden="true" />
        </Link>
        <nav className="atlas-main-nav" aria-label={t('atlas.primaryNav')}>
          {[...publicLinks, ...community].map(link)}
          {staff.length > 0 && <>
            <span className="atlas-nav-divider" role="separator" aria-label={t('menu.staff')} />
            {staff.map(link)}
          </>}
        </nav>
        <div className="atlas-header-tools">
          <button type="button" className="atlas-language" lang={nextLang} onClick={() => void i18n.changeLanguage(nextLang)}>
            {nextLang === 'ur' ? 'اردو' : 'English'}
          </button>
          <a href="tel:1122" className="atlas-call">{t('menu.call')}</a>
          <NavLink to="/login" className="atlas-account">{t(session ? 'auth.account' : 'menu.login')}</NavLink>
        </div>
      </div>
    </header>
  )
}
