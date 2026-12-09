import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useAuth } from '../api/session'
import { AtlasArrow } from '../components/AtlasUtility'
import { VolunteerRegisterModal } from '../components/VolunteerRegisterModal'
import { slowNetwork } from '../lib/network'

const phases = ['during', 'before', 'after'] as const

function SafetyIcon({ name }: { name: 'shield' | 'check' | 'phone' | 'home' | 'bag' | 'after' | 'shelters' | 'document' | 'alert' | 'help' }) {
  const common = {
    viewBox: '0 0 24 24',
    width: 24,
    height: 24,
    'aria-hidden': true as const,
    focusable: false as const,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  }
  if (name === 'shield') return <svg {...common}><path d="M12 3 19 6v5.5c0 4.3-2.8 7.7-7 9.5-4.2-1.8-7-5.2-7-9.5V6l7-3Z" /><path d="m8.5 12 2.3 2.3 4.8-5" /></svg>
  if (name === 'check') return <svg {...common}><path d="m5 12 4.5 4.5L19 7" /></svg>
  if (name === 'phone') return <svg {...common}><path d="M7.1 3.8 9.3 7l-1.8 2a15 15 0 0 0 7.5 7.5l2-1.8 3.2 2.2-.8 3.2a2 2 0 0 1-2.2 1.5C9.5 20.5 3.5 14.5 2.4 6.8A2 2 0 0 1 4 4.6l3.1-.8Z" /></svg>
  if (name === 'home' || name === 'after') return <svg {...common}><path d="m3 11 9-7 9 7v9H3v-9Z" /><path d="M9 20v-6h6v6" />{name === 'after' && <path d="m16 13 1.5 1.5L21 11" />}</svg>
  if (name === 'bag') return <svg {...common}><path d="M5 8h14l1.5 13h-17L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2m-3 4v5m-2.5-2.5h5" /></svg>
  if (name === 'shelters') return <svg {...common}><path d="M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z" /><path d="m8.5 10 3.5-3 3.5 3v3.5h-7V10Z" /></svg>
  if (name === 'document') return <svg {...common}><path d="M6 3h8l5 5v13H6V3Z" /><path d="M14 3v5h5M9 12h7m-7 4h7" /></svg>
  if (name === 'alert') return <svg {...common}><path d="m12 3 10 18H2L12 3Z" /><path d="M12 9v5m0 3h.01" /></svg>
  return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M9.8 9a2.3 2.3 0 1 1 4.2 1.3c-.9 1.1-2 1.2-2 2.7m0 3h.01" /></svg>
}

export function SafetyInfoPage() {
  const { t } = useTranslation()
  const { session } = useAuth()
  const isResident = session?.role === 'RESIDENT'
  const [volunteerOpen, setVolunteerOpen] = useState(false)
  return (
    <div className="atlas-safety-page">
      <section className="fw-dash-hero fw-safety-hero" aria-labelledby="safety-title">
        {!slowNetwork() && (
          <img
            src="/images/safety-hero.jpg"
            srcSet="/images/safety-hero-720.jpg 720w, /images/safety-hero.jpg 1376w"
            sizes="(max-width: 48rem) 100vw, 1280px"
            width={1376}
            height={768}
            alt=""
            decoding="async"
            className="fw-dash-hero-img"
          />
        )}
        <div className="fw-dash-hero-scrim" aria-hidden="true" />
        <div className="fw-dash-hero-content">
          <div className="fw-dash-hero-left">
            <span className="fw-hero-risk-pill" data-level="LOW">
              <SafetyIcon name="shield" />
              <span>{t('nav.safety')}</span>
            </span>
            <h1 id="safety-title" className="fw-dash-hero-title">{t('safety.title')}</h1>
            <p className="fw-dash-hero-location fw-safety-hero-sub">{t('safety.emergencyHelp')}</p>
          </div>
          <a href="tel:1122" className="atlas-safety-emergency">
            <SafetyIcon name="phone" />
            <span>
              <strong>{t('menu.call')}</strong>
              <small>{t('safety.emergencyAction')} <AtlasArrow /></small>
            </span>
          </a>
        </div>
      </section>

      <div className="atlas-safety-phases">
        {phases.map((phase, index) => {
          const steps = t(`safety.${phase}.steps`, { returnObjects: true }) as string[]
          return (
            <section key={phase} aria-labelledby={`safety-${phase}`} className={`fw-card atlas-safety-card atlas-safety-card-${phase}`}>
              <header className="atlas-safety-card-heading">
                <span className="atlas-safety-number">{index + 1}</span>
                <div>
                  <h2 id={`safety-${phase}`}>{t(`safety.${phase}.title`)}</h2>
                  <p>{t(`safety.${phase}Subtitle`)}</p>
                </div>
              </header>
              <div className="atlas-safety-art">
                <img
                  src={`/images/safety-${phase}.jpg`}
                  width={720}
                  height={300}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <ul>
                {steps.map((step) => <li key={step}><SafetyIcon name="check" />{step}</li>)}
              </ul>
              {phase === 'before' ? (
                <a className="atlas-safety-callout" href="https://ndma.gov.pk/public/storage/guidelines/July2025/ygvZTOakClezx1kiydxN.pdf" target="_blank" rel="noreferrer">
                  <SafetyIcon name="document" />{t(`safety.${phase}Callout`)} <AtlasArrow />
                </a>
              ) : (
                <p className="atlas-safety-callout">
                  <SafetyIcon name={phase === 'during' ? 'alert' : 'shield'} />{t(`safety.${phase}Callout`)}
                </p>
              )}
            </section>
          )
        })}
      </div>

      <section className="fw-card atlas-safety-quick" aria-labelledby="safety-quick-title">
        <div className="fw-card-head">
          <div>
            <h2 id="safety-quick-title">
              <SafetyIcon name="help" />
              <span>{t('safety.quickLinks')}</span>
            </h2>
            <p className="atlas-safety-quick-note">{t('safety.quickLinksNote')}</p>
          </div>
        </div>
        <nav className="fw-resource-grid" aria-label={t('safety.resources')}>
          <Link to="/shelters" className="fw-resource-tile">
            <span className="fw-resource-icon"><SafetyIcon name="shelters" /></span>
            <strong>{t('atlas.findShelters')}</strong>
            <small>{t('safety.sheltersNote')}</small>
          </Link>
          <a href="https://ffd.pmd.gov.pk/" target="_blank" rel="noreferrer" className="fw-resource-tile">
            <span className="fw-resource-icon"><SafetyIcon name="document" /></span>
            <strong>{t('risk.bulletins')}</strong>
            <small>{t('safety.warningsNote')}</small>
          </a>
          <Link to="/request-help" className="fw-resource-tile">
            <span className="fw-resource-icon"><SafetyIcon name="alert" /></span>
            <strong>{t('nav.request-help')}</strong>
            <small>{t('safety.requestHelpNote')}</small>
          </Link>
          <a href="tel:1122" className="fw-resource-tile">
            <span className="fw-resource-icon"><SafetyIcon name="phone" /></span>
            <strong>{t('menu.call')}</strong>
            <small>{t('safety.callNote')}</small>
          </a>
          {isResident && (
            <button type="button" className="fw-resource-tile" onClick={() => setVolunteerOpen(true)}>
              <span className="fw-resource-icon"><SafetyIcon name="shield" /></span>
              <strong>{t('relief.registerVolunteer')}</strong>
              <small>{t('relief.registerVolunteerNote')}</small>
            </button>
          )}
        </nav>
      </section>
      <VolunteerRegisterModal open={volunteerOpen} onClose={() => setVolunteerOpen(false)} />
    </div>
  )
}
