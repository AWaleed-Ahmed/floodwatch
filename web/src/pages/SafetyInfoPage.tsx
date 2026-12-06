import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { AtlasArrow } from '../components/AtlasUtility'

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

function SafetyArtwork({ phase }: { phase: typeof phases[number] }) {
  if (phase === 'during') {
    return (
      <svg viewBox="0 0 360 132" aria-hidden="true" focusable="false">
        <path d="M0 94c24-14 48 14 72 0s48 14 72 0 48 14 72 0 48 14 72 0 48 14 72 0v38H0Z" fill="#58b8ed" />
        <path d="M0 111c24-14 48 14 72 0s48 14 72 0 48 14 72 0 48 14 72 0 48 14 72 0" fill="none" stroke="#d7f2ff" strokeWidth="5" />
        <path d="m79 76 63-50 67 50v29H79V76Z" fill="#fff" stroke="#1f4d7a" strokeWidth="4" strokeLinejoin="round" />
        <path d="m69 77 73-58 78 58-10 10-68-51-64 51-9-10Z" fill="#ef6256" stroke="#1f4d7a" strokeWidth="4" strokeLinejoin="round" />
        <path d="M129 105V77h27v28m17-50h14v16h-14Z" fill="#b9ddfb" stroke="#1f4d7a" strokeWidth="3" />
        <path d="M51 92V67m-10 11 10-16 10 16m187 14V65m-10 11 10-16 10 16" fill="none" stroke="#27805f" strokeWidth="7" strokeLinecap="round" />
      </svg>
    )
  }
  if (phase === 'before') {
    return (
      <svg viewBox="0 0 360 132" aria-hidden="true" focusable="false">
        <ellipse cx="180" cy="112" rx="150" ry="12" fill="#dbeafe" />
        <rect x="96" y="35" width="116" height="75" rx="12" fill="#f2573f" stroke="#8b332c" strokeWidth="4" />
        <path d="M130 35v-8a24 24 0 0 1 48 0v8" fill="none" stroke="#8b332c" strokeWidth="7" strokeLinecap="round" />
        <rect x="141" y="56" width="28" height="31" rx="3" fill="#fff" />
        <path d="M155 61v21m-10-10h20" stroke="#e23f38" strokeWidth="7" strokeLinecap="round" />
        <rect x="229" y="34" width="31" height="70" rx="8" fill="#3ba8e8" stroke="#2375a8" strokeWidth="4" />
        <path d="M237 34v-9h15v9m-19 18h23" fill="none" stroke="#d8f4ff" strokeWidth="4" strokeLinecap="round" />
        <rect x="55" y="69" width="32" height="36" rx="4" fill="#e1a332" stroke="#9e6421" strokeWidth="4" />
        <path d="M55 80h32m95 27 36-19 8 15-36 19Z" fill="#f7bd4c" stroke="#a56c26" strokeWidth="3" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 360 132" aria-hidden="true" focusable="false">
      <path d="M18 106h324" stroke="#65a66c" strokeWidth="9" strokeLinecap="round" />
      <path d="m89 65 84-48 83 48v44H89V65Z" fill="#fff" stroke="#315675" strokeWidth="4" strokeLinejoin="round" />
      <path d="m78 65 95-58 95 58-10 11-85-51-85 51-10-11Z" fill="#d97655" stroke="#315675" strokeWidth="4" strokeLinejoin="round" />
      <path d="M122 109V76h31v33m32-40h26v23h-26Z" fill="#c7e5fa" stroke="#315675" strokeWidth="3" />
      <circle cx="286" cy="82" r="31" fill="#fff" stroke="#28a767" strokeWidth="8" />
      <path d="m270 82 11 11 22-24" fill="none" stroke="#28a767" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M48 99V74m-10 11 10-16 10 16m226 22V72m-10 11 10-16 10 16" fill="none" stroke="#34855a" strokeWidth="7" strokeLinecap="round" />
    </svg>
  )
}

export function SafetyInfoPage() {
  const { t } = useTranslation()
  return (
    <div className="atlas-safety-page">
      <section className="atlas-safety-hero" aria-labelledby="safety-title">
        <div className="atlas-safety-hero-copy">
          <span className="atlas-safety-hero-icon"><SafetyIcon name="shield" /></span>
          <div>
            <h1 id="safety-title">{t('safety.title')}</h1>
            <p>{t('safety.emergencyHelp')}</p>
          </div>
        </div>
        <a href="tel:1122" className="atlas-safety-emergency">
          <SafetyIcon name="phone" />
          <span><strong>{t('menu.call')}</strong><small>{t('safety.emergencyAction')} <AtlasArrow /></small></span>
        </a>
      </section>

      <div className="atlas-safety-phases">
        {phases.map((phase, index) => {
          const steps = t(`safety.${phase}.steps`, { returnObjects: true }) as string[]
          return (
            <section key={phase} aria-labelledby={`safety-${phase}`} className={`atlas-safety-card atlas-safety-card-${phase}`}>
              <header className="atlas-safety-card-heading">
                <span className="atlas-safety-number">{index + 1}</span>
                <div>
                  <h2 id={`safety-${phase}`}>{t(`safety.${phase}.title`)}</h2>
                  <p>{t(`safety.${phase}Subtitle`)}</p>
                </div>
              </header>
              <div className={`atlas-safety-art atlas-safety-art-${phase}`}>
                <SafetyArtwork phase={phase} />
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

      <section className="atlas-safety-quick" aria-labelledby="safety-quick-title">
        <div className="atlas-safety-quick-heading">
          <span className="atlas-safety-quick-icon"><SafetyIcon name="help" /></span>
          <div>
            <h2 id="safety-quick-title">{t('safety.quickLinks')}</h2>
            <p>{t('safety.quickLinksNote')}</p>
          </div>
        </div>
        <nav aria-label={t('safety.resources')}>
          <Link to="/shelters">
            <SafetyIcon name="shelters" />
            <span><strong>{t('atlas.findShelters')}</strong><small>{t('safety.sheltersNote')}</small></span>
            <AtlasArrow />
          </Link>
          <a href="https://ffd.pmd.gov.pk/" target="_blank" rel="noreferrer">
            <SafetyIcon name="document" />
            <span><strong>{t('risk.bulletins')}</strong><small>{t('safety.warningsNote')}</small></span>
            <AtlasArrow diagonal />
          </a>
          <Link to="/request-help">
            <SafetyIcon name="alert" />
            <span><strong>{t('nav.request-help')}</strong><small>{t('safety.requestHelpNote')}</small></span>
            <AtlasArrow />
          </Link>
          <a href="tel:1122">
            <SafetyIcon name="phone" />
            <span><strong>{t('menu.call')}</strong><small>{t('safety.callNote')}</small></span>
            <AtlasArrow diagonal />
          </a>
        </nav>
      </section>
    </div>
  )
}
