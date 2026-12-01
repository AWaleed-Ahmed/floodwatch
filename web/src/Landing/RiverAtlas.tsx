import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { AtlasArrow, SafetyLinks } from '../components/AtlasUtility'
import { AreaPicker } from '../components/AreaPicker'
import { useSelectedArea } from '../hooks/useSelectedArea'
import type { RiverDiagram } from './RiverDiagram'
import { whenIdle } from './whenIdle'

export function RiverAtlas() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { areas, areaId, setAreaId, loading, error } = useSelectedArea()
  const available = !loading && areas.some((area) => area.id === areaId)
  const [Diagram, setDiagram] = useState<typeof RiverDiagram | null>(null)
  useEffect(() => {
    let current = true
    const cancel = whenIdle(() => {
      void import('./RiverDiagram').then((module) => {
        if (current) setDiagram(() => module.RiverDiagram)
      }).catch(() => {
        // The form remains usable if the optional illustration could not load.
      })
    })
    return () => { current = false; cancel() }
  }, [])

  return (
    <div className="atlas-enter">
      <section className="atlas-grid atlas-hero">
        <div className="atlas-hero-copy">
          <p className="atlas-eyebrow">{t('atlas.region')}</p>
          <h1>{t('atlas.headline')}</h1>
          <p className="atlas-hero-intro">{t('atlas.intro')}</p>
          <form className="atlas-hero-form" onSubmit={(event) => {
            event.preventDefault()
            if (available && areaId) {
              setAreaId(areaId)
              void navigate('/dashboard?' + new URLSearchParams({ area: areaId }).toString())
            }
          }}>
            <AreaPicker areas={areas} areaId={areaId} onChange={setAreaId} />
            {loading && <span role="status" className="atlas-note">{t('common.loading')}</span>}
            {!loading && !available && <span role="status" className="atlas-note">{t(error ? 'risk.areasFailed' : 'risk.noAreas')}</span>}
            <button className="atlas-primary" type="submit" disabled={!available}>
              <span>{t('atlas.viewForecast')}</span>
              <span className="atlas-primary-icon"><AtlasArrow diagonal /></span>
            </button>
          </form>
        </div>
        {Diagram
          ? <Diagram areas={areas} areaId={areaId} select={setAreaId} />
          : <div className="atlas-figure atlas-figure-placeholder" aria-hidden="true"><div className="atlas-chart-map" /></div>}
      </section>
      <SafetyLinks />
    </div>
  )
}
