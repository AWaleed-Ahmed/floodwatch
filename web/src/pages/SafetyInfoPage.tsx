import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { AtlasArrow } from '../components/AtlasUtility'

const phases = ['during', 'before', 'after'] as const

export function SafetyInfoPage() {
  const { t } = useTranslation()
  return (
    <div className="atlas-safety-page">
      <header className="atlas-dashboard-heading">
        <div>
          <h1 className="atlas-dashboard-title">{t('safety.title')}</h1>
          <p className="atlas-alerts-intro">{t('safety.emergencyHelp')}</p>
        </div>
        <a href="tel:1122" className="atlas-primary">
          <span>{t('menu.call')}</span><span className="atlas-primary-icon"><AtlasArrow diagonal /></span>
        </a>
      </header>
      <div className="atlas-safety-phases">
        {phases.map((phase) => {
          const steps = t(`safety.${phase}.steps`, { returnObjects: true }) as string[]
          return (
            <section key={phase} aria-labelledby={`safety-${phase}`}>
              <h2 id={`safety-${phase}`}>{t(`safety.${phase}.title`)}</h2>
              <ul>{steps.map((step) => <li key={step}>{step}</li>)}</ul>
            </section>
          )
        })}
      </div>
      <nav className="atlas-risk-actions" aria-label={t('safety.resources')}>
        <Link to="/shelters" className="atlas-auth-text-link">{t('atlas.findShelters')} <AtlasArrow /></Link>
        <a href="https://ffd.pmd.gov.pk/" className="atlas-auth-text-link" target="_blank" rel="noreferrer">{t('risk.bulletins')} <AtlasArrow diagonal /></a>
        <a href="https://ndma.gov.pk/public/storage/guidelines/July2025/ygvZTOakClezx1kiydxN.pdf" className="atlas-auth-text-link" target="_blank" rel="noreferrer">{t('safety.ndmaGuide')} <AtlasArrow diagonal /></a>
      </nav>
    </div>
  )
}
