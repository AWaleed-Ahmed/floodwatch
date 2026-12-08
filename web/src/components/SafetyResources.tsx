import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { AtlasArrow } from './AtlasUtility'
import { DashIcon } from './DashIcon'

/** Four ways to act on the risk: find a shelter, read safety steps, ask for help, follow alerts. */
export function SafetyResourcesCard({ areaId }: { areaId: string }) {
  const { t } = useTranslation()

  const tiles = [
    { to: '/shelters', key: 'shelter', icon: 'home' },
    { to: '/safety', key: 'safety', icon: 'shieldCheck' },
    { to: '/request-help', key: 'help', icon: 'lifebuoy' },
    { to: '/alerts?' + new URLSearchParams({ area: areaId }), key: 'alerts', icon: 'bell' },
  ] as const

  return (
    <section className="fw-card fw-resources-card" aria-labelledby="home-actions-title">
      <div className="fw-card-head">
        <h2 id="home-actions-title">
          {t('home.safetyResources')}
        </h2>
      </div>

      <nav aria-label={t('home.actionsLabel')}>
        <ul className="fw-resource-list">
          {tiles.map((tile) => (
            <li key={tile.key}>
              <Link to={tile.to} className="fw-resource-row">
                <span className="fw-resource-icon"><DashIcon name={tile.icon} size={20} /></span>
                <span className="fw-resource-text">
                  <strong>{t('home.actions.' + tile.key + '.title')}</strong>
                  <small>{t('home.actions.' + tile.key + '.note')}</small>
                </span>
                <AtlasArrow />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  )
}
