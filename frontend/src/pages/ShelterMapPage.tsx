import 'leaflet/dist/leaflet.css'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet'
import { api } from '../api/client'
import type { Shelter, ShelterStatus } from '../api/types'
import { AreaPicker } from '../components/AreaPicker'
import { AtlasArrow } from '../components/AtlasUtility'
import { Banner } from '../components/Banner'
import { useSelectedArea } from '../hooks/useSelectedArea'

const TILE_URL = import.meta.env.VITE_OSM_TILE_URL ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIBUTION = import.meta.env.VITE_OSM_ATTRIBUTION ?? '© OpenStreetMap contributors'
const COLOURS: Record<ShelterStatus, string> = { OPEN: '#2e7d32', FULL: '#c62828', CLOSED: '#616161', UNCONFIRMED: '#f9a825' }

type Result = { areaId: string } & ({ shelters: Shelter[] } | { failed: true })

function Recenter({ lat, lon }: { lat: number; lon: number }) {
  const map = useMap()
  useEffect(() => {
    map.setView([lat, lon], 12)
  }, [map, lat, lon])
  return null
}

const directions = (s: Shelter) => `https://www.openstreetmap.org/directions?route=%3B${s.latitude}%2C${s.longitude}`

function ShelterDetails({ shelter }: { shelter: Shelter }) {
  const { t, i18n } = useTranslation()
  const number = new Intl.NumberFormat(i18n.language === 'ur' ? 'ur-PK' : 'en-PK')
  return (
    <>
      <h3 dir="auto">{shelter.name}</h3>
      {shelter.sample && <span className="atlas-alert-demo">{t('shelters.sampleTag')}</span>}
      <dl className="atlas-shelter-details">
        <div>
          <dt>{t('shelters.status')}</dt>
          <dd><span className="atlas-shelter-dot" style={{ backgroundColor: COLOURS[shelter.status] }} aria-hidden="true" />{t(`shelterStatus.${shelter.status}`)}</dd>
        </div>
        <div><dt>{t('shelters.capacity')}</dt><dd>{number.format(shelter.capacity)}</dd></div>
        {shelter.contact && <div><dt>{t('shelters.contact')}</dt><dd><bdi>{shelter.contact}</bdi></dd></div>}
      </dl>
      <a className="atlas-auth-text-link" href={directions(shelter)} target="_blank" rel="noreferrer">
        {t('shelters.directions')} <AtlasArrow diagonal />
      </a>
    </>
  )
}

export function ShelterMapPage() {
  const { t } = useTranslation()
  const { areas, areaId, setAreaId, error, loading } = useSelectedArea()
  const [result, setResult] = useState<Result | null>(null)
  const [attempt, setAttempt] = useState(0)
  const area = areas.find((a) => a.id === areaId)
  const selectedId = area?.id

  useEffect(() => {
    if (!selectedId) return
    let current = true
    api
      .shelters(selectedId)
      .then((shelters) => current && setResult({ areaId: selectedId, shelters }))
      .catch(() => current && setResult({ areaId: selectedId, failed: true }))
    return () => {
      current = false
    }
  }, [selectedId, attempt])

  const fresh = result?.areaId === selectedId ? result : null
  const shelters = fresh && 'shelters' in fresh ? fresh.shelters : []

  return (
    <div className="atlas-shelters">
      <header className="atlas-dashboard-heading">
        <div>
          <h1 className="atlas-dashboard-title">{t('shelters.title')}</h1>
          <p className="atlas-alerts-intro">{t('shelters.beforeTravel')}</p>
        </div>
        <AreaPicker areas={areas} areaId={areaId} onChange={setAreaId} />
      </header>
      {(loading || (area && !fresh)) && <p role="status" className="atlas-risk-loading">{t('common.loading')}</p>}
      {error && <Banner tone="error">{t('risk.areasFailed')}</Banner>}
      {!loading && !error && !area && <p>{t('risk.noAreas')}</p>}
      {fresh && 'failed' in fresh && (
        <Banner tone="error">
          {t('shelters.loadFailed')}{' '}
          <button type="button" className="atlas-alert-link-button" onClick={() => {
            setResult(null)
            setAttempt((value) => value + 1)
          }}>{t('risk.retry')}</button>
        </Banner>
      )}
      {fresh && 'shelters' in fresh && !shelters.length && <p>{t('shelters.empty')}</p>}
      {shelters.some((shelter) => shelter.sample) && <Banner tone="warn">{t('shelters.sampleHelp')}</Banner>}

      {area && shelters.length > 0 && (
        <div className="atlas-shelter-grid">
          <section aria-labelledby="shelter-list-title">
            <h2 id="shelter-list-title">{t('shelters.list')}</h2>
            <ul className="atlas-shelter-list">
              {shelters.map((shelter) => <li key={shelter.id}><ShelterDetails shelter={shelter} /></li>)}
            </ul>
          </section>
          <section aria-labelledby="shelter-map-title">
            <h2 id="shelter-map-title">{t('shelters.map')}</h2>
            <MapContainer center={[area.latitude, area.longitude]} zoom={12} className="atlas-shelter-map" scrollWheelZoom={false}>
              <TileLayer url={TILE_URL} attribution={ATTRIBUTION} />
              <Recenter lat={area.latitude} lon={area.longitude} />
              {shelters.map((shelter) => (
                <CircleMarker
                  key={shelter.id}
                  center={[shelter.latitude, shelter.longitude]}
                  radius={10}
                  pathOptions={{ color: COLOURS[shelter.status], fillColor: COLOURS[shelter.status], fillOpacity: 0.8 }}
                >
                  <Popup><ShelterDetails shelter={shelter} /></Popup>
                </CircleMarker>
              ))}
            </MapContainer>
          </section>
        </div>
      )}
    </div>
  )
}
