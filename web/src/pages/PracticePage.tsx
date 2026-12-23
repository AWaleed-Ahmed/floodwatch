import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { ForecastDrillCard } from '../components/FloodDecisionCard'
import { RiverEvidenceCard } from '../components/RiverEvidenceCard'

/** Learning material kept off the dashboard: one real past flood and the classroom drill. */
export function PracticePage() {
  const { t } = useTranslation()
  return (
    <div className="atlas-enter fw-practice">
      <header className="fw-cases-head">
        <h1>{t('practice.title')}</h1>
        <p>{t('practice.intro')}</p>
        <Link to="/dashboard" className="fw-section-link">{t('practice.back')}</Link>
      </header>
      <RiverEvidenceCard defaultOpen />
      <ForecastDrillCard defaultOpen />
    </div>
  )
}
