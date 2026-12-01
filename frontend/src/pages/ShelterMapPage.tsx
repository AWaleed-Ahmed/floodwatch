import 'leaflet/dist/leaflet.css'
import { useEffect, useRef, useState } from 'react'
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

function ShelterMapView({ shelters, selected }: { shelters: Shelter[]; selected: Shelter | undefined }) {
  const map = useMap()
  useEffect(() => {
    if (selected) {
      map.setView([selected.latitude, selected.longitude], 15, { animate: false })
    } else {
      map.fitBounds(shelters.map((shelter) => [shelter.latitude, shelter.longitude]), {
        padding: [32, 32], maxZoom: 14, animate: false,
      })
    }
  }, [map, shelters, selected])
  return null
}

function ShelterDetails({ shelter, showOnMap }: { shelter: Shelter; showOnMap?: () => void }) {
  const { t, i18n } = useTranslation()
  const number = new Intl.NumberFormat(i18n.language === 'ur' ? 'ur-PK' : 'en-PK')
  const destination = `${shelter.latitude},${shelter.longitude}`
  const navigate = shelter.status === 'OPEN' && !shelter.sample
  const google = new URLSearchParams({ api: '1', destination })
  if (navigate) google.set('dir_action', 'navigate')
  const apple = new URLSearchParams({ destination })
  const osm = new URLSearchParams({ route: ';' + destination })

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
      <div className="atlas-shelter-actions">
        <a className="atlas-auth-text-link" href={'https://www.google.com/maps/dir/?' + google} target="_blank" rel="noreferrer">
          {t(navigate ? 'shelters.navigateGoogle' : 'shelters.previewGoogle')} <AtlasArrow diagonal />
        </a>
        <a className="atlas-auth-text-link" href={'https://maps.apple.com/directions?' + apple} target="_blank" rel="noreferrer">
          {t(navigate ? 'shelters.directionsApple' : 'shelters.previewApple')} <AtlasArrow diagonal />
        </a>
        <a className="atlas-auth-text-link" href={'https://www.openstreetmap.org/directions?' + osm} target="_blank" rel="noreferrer">
          {t('shelters.openStreetMap')} <AtlasArrow diagonal />
        </a>
        {showOnMap && <button type="button" className="atlas-alert-link-button" onClick={showOnMap}>{t('shelters.showOnMap')}</button>}
      </div>
    </>
  )
}

export function ShelterMapPage() {
  const { t } = useTranslation()
  const { areas, areaId, setAreaId, error, loading } = useSelectedArea()
  const [result, setResult] = useState<Result | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [focusedShelterId, setFocusedShelterId] = useState<string | null>(null)
  const mapHeading = useRef<HTMLHeadingElement>(null)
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
  const focusedShelter = shelters.find((shelter) => shelter.id === focusedShelterId)

  function showOnMap(shelter: Shelter) {
    setFocusedShelterId(shelter.id)
    mapHeading.current?.focus({ preventScroll: true })
    mapHeading.current?.scrollIntoView({ block: 'start' })
  }

  return (
    <div className="atlas-shelters">
      <header className="atlas-dashboard-heading">
        <div>
          <h1 className="atlas-dashboard-title">{t('shelters.title')}</h1>
          <p className="atlas-alerts-intro">{t('shelters.beforeTravel')}</p>
        </div>
        <AreaPicker areas={areas} areaId={areaId} onChange={(id) => {
          setFocusedShelterId(null)
          setAreaId(id)
        }} />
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
            <p className="atlas-shelter-note">{t('shelters.routeHelp')}</p>
            <ul className="atlas-shelter-list">
              {shelters.map((shelter) => (
                <li key={shelter.id}><ShelterDetails shelter={shelter} showOnMap={() => showOnMap(shelter)} /></li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="shelter-map-title">
            <div className="atlas-shelter-map-heading">
              <h2 id="shelter-map-title" ref={mapHeading} tabIndex={-1}>{t('shelters.map')}</h2>
              <button type="button" className="atlas-alert-link-button" disabled={!focusedShelter}
                onClick={() => setFocusedShelterId(null)}>{t('shelters.showAllOnMap')}</button>
            </div>
            <p className="atlas-shelter-note" role="status">
              {focusedShelter ? <>{t('shelters.selectedShelter')} <bdi>{focusedShelter.name}</bdi></> : t('shelters.allOnMap')}
            </p>
            <MapContainer key={area.id} center={[area.latitude, area.longitude]} zoom={12} className="atlas-shelter-map" scrollWheelZoom={false}>
              <TileLayer url={TILE_URL} attribution={ATTRIBUTION} />
              <ShelterMapView shelters={shelters} selected={focusedShelter} />
              {shelters.map((shelter) => (
                <CircleMarker
                  key={shelter.id}
                  center={[shelter.latitude, shelter.longitude]}
                  radius={shelter.id === focusedShelterId ? 14 : 10}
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
