import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { api } from '../api/client'

export function AtlasArrow({ diagonal = false }: { diagonal?: boolean }) {
  return (
    <svg className="atlas-arrow" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" focusable="false">
      <path d={diagonal ? 'M6 18 18 6M9 6h9v9' : 'M4 12h15m-6-6 6 6-6 6'} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function SafetyLinks() {
  const { t } = useTranslation()
  return (
    <nav className="atlas-safety-links" aria-label={t('atlas.safetyNav')}>
      <Link to="/shelters">
        <span><strong>{t('atlas.findShelters')}</strong><small>{t('atlas.sheltersNote')}</small></span>
        <AtlasArrow />
      </Link>
      <Link to="/safety">
        <span><strong>{t('atlas.safetySteps')}</strong><small>{t('atlas.safetyNote')}</small></span>
        <AtlasArrow />
      </Link>
    </nav>
  )
}

export function AtlasFooter() {
  const { t } = useTranslation()
  const [support, setSupport] = useState<string | null>(null)
  useEffect(() => {
    let current = true
    void api.support().then((contact) => { if (current) setSupport(contact.mailto) }).catch(() => {})
    return () => { current = false }
  }, [])

  return (
    <footer className="atlas-footer">
      <div className="atlas-wrap atlas-footer-row">
        <p>{t('common.footer')}</p>
        <div>
          {support && <a href={support}>{t('atlas.websiteSupport')}</a>}
          <a href="tel:1122" className="atlas-emergency">{t('menu.call')} <AtlasArrow diagonal /></a>
        </div>
      </div>
    </footer>
  )
}
