import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet'
import { api } from '../api/client'
import { areaLabel } from '../api/areaLabel'
import type { Area, Shelter, ShelterStatus } from '../api/types'
import { AreaPicker } from '../components/AreaPicker'
import { Banner } from '../components/Banner'
import { TechnicalDetails } from '../components/TechnicalDetails'
import { useSelectedArea } from '../hooks/useSelectedArea'
import { distanceKm } from '../lib/distance'
import { locate, nearest, useUserLocation, type Point } from '../lib/location'

const TILE_URL = import.meta.env.VITE_OSM_TILE_URL ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIBUTION = import.meta.env.VITE_OSM_ATTRIBUTION ?? '© OpenStreetMap contributors'
const STATUSES: ShelterStatus[] = ['OPEN', 'FULL', 'CLOSED', 'UNCONFIRMED']
const NEAREST_COUNT = 3
/** Pins closer than this many screen pixels are drawn as one numbered bubble until the user zooms in. */
const CLUSTER_PX = 52
const CLUSTER_UNTIL_ZOOM = 15
const OSM = { name: 'OpenStreetMap', url: 'https://www.openstreetmap.org/copyright', licence: 'ODbL' }

type Mode = 'nearest' | 'all'
type Loaded = { key: string; shelters: Shelter[] } | { key: string; failed: true }

const pointKey = (point: Point) => point.lat.toFixed(4) + ',' + point.lon.toFixed(4)
const isApple = () => typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)

function pinIcon(status: ShelterStatus, label = '', focused = false) {
  return L.divIcon({
    className: 'fw-pin-wrap',
    html: `<span class="fw-pin" data-status="${status}"${focused ? ' data-focused="true"' : ''}>${label}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -14],
  })
}

function clusterIcon(count: number) {
  return L.divIcon({ className: 'fw-pin-wrap', html: `<span class="fw-cluster">${count}</span>`, iconSize: [38, 38], iconAnchor: [19, 19] })
}

/** Plain-language status with how long ago staff set it. */
function StatusLine({ shelter }: { shelter: Shelter }) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language === 'ur' ? 'ur-PK' : 'en-PK'
  let when: string | null = null
  if (shelter.statusUpdatedAt) {
    const minutes = Math.round((Date.parse(shelter.statusUpdatedAt) - Date.now()) / 60000)
    const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
    when = Math.abs(minutes) < 60 ? format.format(minutes, 'minute')
      : Math.abs(minutes) < 60 * 48 ? format.format(Math.round(minutes / 60), 'hour')
      : format.format(Math.round(minutes / 1440), 'day')
  }
  return (
    <p className="atlas-shelter-status" data-status={shelter.status}>
      <span className="fw-status-dot" aria-hidden="true" />
      <strong>{t('shelterStatus.' + shelter.status)}</strong>
      <span className="atlas-shelter-when">{when ? t('shelters.updatedAgo', { when }) : t('shelters.notChecked')}</span>
    </p>
  )
}

/**
 * Route links from the user (when known) to the shelter. Without a starting point the map app uses the
 * phone's own location. Apple Maps comes first on Apple devices.
 */
export function directionLinks(shelter: Pick<Shelter, 'latitude' | 'longitude'>, from: Point | null, appleFirst: boolean) {
  const destination = `${shelter.latitude},${shelter.longitude}`
  const google = new URLSearchParams({ api: '1', destination, travelmode: 'driving' })
  const apple = new URLSearchParams({ daddr: destination, dirflg: 'd' })
  if (from) {
    google.set('origin', `${from.lat},${from.lon}`)
    apple.set('saddr', `${from.lat},${from.lon}`)
  }
  const links = [
    { key: 'google', label: 'shelters.googleMaps', href: 'https://www.google.com/maps/dir/?' + google },
    { key: 'apple', label: 'shelters.appleMaps', href: 'https://maps.apple.com/?' + apple },
  ]
  return appleFirst ? links.reverse() : links
}

/** One button that opens a short menu with Google Maps and Apple Maps (Apple first on Apple devices). */
function DirectionsMenu({ shelter, from }: { shelter: Shelter; from: Point | null }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !box.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  const links = directionLinks(shelter, from, isApple()).map((link) => ({ ...link, label: t(link.label) }))

  return (
    <div className="atlas-directions" ref={box}>
      <button type="button" className="atlas-directions-button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M10 2 18 10 10 18 2 10Z M7.5 12V9.5h4V8l2.5 2.25-2.5 2.25V11H9v1" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>
        {t('shelters.directions')}
      </button>
      {open && (
        <ul className="atlas-directions-menu">
          {links.map((link) => (
            <li key={link.key}>
              <a href={link.href} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}>{link.label}</a>
            </li>
          ))}
          <li className="atlas-directions-note">{t('shelters.routeNote')}</li>
        </ul>
      )}
    </div>
  )
}

function ShelterCard({ shelter, number, from, origin, areas, onShow, compact = false }: {
  shelter: Shelter; number?: number; from: Point | null; origin: Point | null; areas: Area[]; onShow?: () => void; compact?: boolean
}) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language === 'ur' ? 'ur-PK' : 'en-PK'
  const km = origin ? distanceKm(origin, { lat: shelter.latitude, lon: shelter.longitude }) : null
  const area = areas.find((item) => item.id === shelter.areaId)
  const shortKm = km === null ? null : new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(Math.max(0.1, Math.round(km * 10) / 10))

  return (
    <article className="atlas-shelter-card" data-status={shelter.status}>
      <div className="atlas-shelter-card-head">
        {number !== undefined && <span className="fw-pin" data-status={shelter.status} aria-hidden="true">{number}</span>}
        <div>
          <h3 dir="auto">{shelter.name}</h3>
          <p className="atlas-shelter-meta">
            {area && <span>{areaLabel(area, t)}</span>}
            {shortKm && <span>{t(from ? 'shelters.kmFromYou' : 'shelters.kmFromCentre', { km: shortKm })}</span>}
          </p>
        </div>
      </div>
      <StatusLine shelter={shelter} />
      <div className="atlas-shelter-actions">
        <DirectionsMenu shelter={shelter} from={from} />
        {onShow && <button type="button" className="atlas-alert-link-button" onClick={onShow}>{t('shelters.showOnMap')}</button>}
      </div>
      {!compact && (
        <TechnicalDetails
          values={[
            { label: t('tech.latitude'), value: shelter.latitude.toFixed(5), unit: '°N' },
            { label: t('tech.longitude'), value: shelter.longitude.toFixed(5), unit: '°E' },
            ...(km === null ? [] : [{ label: t(from ? 'tech.distanceFromYou' : 'tech.distanceFromCentre'), value: km.toFixed(2), unit: 'km' }]),
            ...(shelter.capacity > 0 ? [{ label: t('shelters.capacity'), value: shelter.capacity }] : []),
            { label: t('tech.shelterId'), value: shelter.id },
          ]}
          sources={[OSM, { name: t('tech.staffStatus') }]}
          updated={shelter.statusUpdatedAt}
          method={t('tech.shelterMethod')}
        />
      )}
    </article>
  )
}

/** Keeps the map framed on what the list shows. */
function MapFrame({ points, focus }: { points: [number, number][]; focus: [number, number] | null }) {
  const map = useMap()
  const key = JSON.stringify(focus ?? points)
  useEffect(() => {
    if (focus) map.setView(focus, 16, { animate: true })
    else if (points.length > 1) map.fitBounds(points, { padding: [36, 36], maxZoom: 15, animate: false })
    else if (points.length === 1) map.setView(points[0], 15, { animate: false })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, key])
  return null
}

/** Groups pins that would overlap at the current zoom; clicking a group zooms into it. */
function ClusteredPins({ shelters, from, origin, areas, focusedId }: {
  shelters: Shelter[]; from: Point | null; origin: Point | null; areas: Area[]; focusedId: string | null
}) {
  const map = useMap()
  const [zoom, setZoom] = useState(() => map.getZoom())
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) })
  /** The map may have zoomed (MapFrame) before this listener was attached, so read the zoom after each render too. */
  useEffect(() => {
    if (map.getZoom() !== zoom) setZoom(map.getZoom())
  })
  const groups = useMemo(() => {
    if (zoom >= CLUSTER_UNTIL_ZOOM) return shelters.map((shelter) => [shelter])
    const cells = new Map<string, Shelter[]>()
    for (const shelter of shelters) {
      const p = map.project([shelter.latitude, shelter.longitude], zoom)
      const key = Math.floor(p.x / CLUSTER_PX) + ':' + Math.floor(p.y / CLUSTER_PX)
      cells.set(key, [...(cells.get(key) ?? []), shelter])
    }
    return [...cells.values()]
  }, [map, zoom, shelters])

  return groups.map((group) => {
    if (group.length === 1) {
      const [shelter] = group
      return (
        <Marker key={shelter.id} position={[shelter.latitude, shelter.longitude]} icon={pinIcon(shelter.status, '', shelter.id === focusedId)}>
          <Popup><ShelterCard shelter={shelter} from={from} origin={origin} areas={areas} compact /></Popup>
        </Marker>
      )
    }
    const bounds = L.latLngBounds(group.map((s) => [s.latitude, s.longitude] as [number, number]))
    return (
      <Marker key={group.map((s) => s.id).join()} position={bounds.getCenter()} icon={clusterIcon(group.length)}
        eventHandlers={{ click: () => map.fitBounds(bounds, { padding: [48, 48], maxZoom: CLUSTER_UNTIL_ZOOM }) }} />
    )
  })
}

function Legend() {
  const { t } = useTranslation()
  return (
    <ul className="atlas-shelter-legend" aria-label={t('shelters.legend')}>
      {STATUSES.map((status) => (
        <li key={status} data-status={status}><span className="fw-status-dot" aria-hidden="true" />{t('shelterStatus.' + status)}</li>
      ))}
    </ul>
  )
}

/** Says where distances are measured from and lets the user check again or go back to their own sector. */
function LocationLine({ area, homeArea, from, onBack }: { area?: Area; homeArea?: Area; from: Point | null; onBack: () => void }) {
  const { t } = useTranslation()
  const location = useUserLocation()
  if (location.status === 'idle' || location.status === 'locating') return <p className="atlas-location-line" role="status">{t('location.finding')}</p>
  if (location.status !== 'ready') {
    return (
      <p className="atlas-location-line" role="status">
        {t('location.failed.' + location.status, { sector: area ? areaLabel(area, t) : '' })}{' '}
        <button type="button" className="atlas-alert-link-button" onClick={locate}>{t('location.tryAgain')}</button>
      </p>
    )
  }
  if (from && homeArea) return <p className="atlas-location-line">{t('location.near', { sector: areaLabel(homeArea, t) })}</p>
  return (
    <p className="atlas-location-line">
      {t('location.browsing', { sector: area ? areaLabel(area, t) : '' })}{' '}
      {homeArea && <button type="button" className="atlas-alert-link-button" onClick={onBack}>{t('location.backTo', { sector: areaLabel(homeArea, t) })}</button>}
    </p>
  )
}

export function ShelterMapPage() {
  const { t } = useTranslation()
  const { areas, areaId, setAreaId, error, loading } = useSelectedArea()
  const location = useUserLocation()
  const [mode, setMode] = useState<Mode>('nearest')
  const [openOnly, setOpenOnly] = useState(false)
  const [query, setQuery] = useState('')
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [attempt, setAttempt] = useState(0)
  const mapHeading = useRef<HTMLHeadingElement>(null)

  const located = location.status === 'ready' ? location.point : null
  const homeArea = located ? nearest(located, areas) : undefined
  const area = areas.find((item) => item.id === areaId)
  /** Distances are from the user while they look at their own sector, otherwise from the chosen sector's centre. */
  const from = located && area && homeArea?.id === area.id ? located : null
  const origin = from ?? (area ? { lat: area.latitude, lon: area.longitude } : null)
  const key = origin ? pointKey(origin) + '#' + attempt : null

  useEffect(() => {
    if (!origin || !key) return
    let current = true
    api.shelters(undefined, origin)
      .then((shelters) => current && setLoaded({ key, shelters }))
      .catch(() => current && setLoaded({ key, failed: true }))
    return () => {
      current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const fresh = loaded && loaded.key === key ? loaded : null
  const all = useMemo(() => (fresh && 'shelters' in fresh ? fresh.shelters : []), [fresh])
  const shown = useMemo(() => all.filter((shelter) => !openOnly || shelter.status === 'OPEN'), [all, openOnly])
  const nearestShelters = shown.slice(0, NEAREST_COUNT)
  const search = query.trim().toLowerCase()
  const matches = useMemo(() => shown.filter((shelter) => {
    if (!search) return true
    const sector = areas.find((item) => item.id === shelter.areaId)
    return shelter.name.toLowerCase().includes(search) || Boolean(sector && areaLabel(sector, t).toLowerCase().includes(search))
  }), [shown, search, areas, t])
  const groups = useMemo(() => {
    const bySector = new Map<string, Shelter[]>()
    for (const shelter of matches) bySector.set(shelter.areaId, [...(bySector.get(shelter.areaId) ?? []), shelter])
    return [...bySector]
  }, [matches])
  const focused = all.find((shelter) => shelter.id === focusedId) ?? null
  const openCount = all.filter((shelter) => shelter.status === 'OPEN').length

  function showOnMap(shelter: Shelter) {
    setFocusedId(shelter.id)
    mapHeading.current?.focus({ preventScroll: true })
    mapHeading.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }

  function switchMode(next: Mode) {
    setMode(next)
    setFocusedId(null)
  }

  const framePoints: [number, number][] = mode === 'nearest'
    ? [...(origin ? [[origin.lat, origin.lon] as [number, number]] : []), ...nearestShelters.map((s) => [s.latitude, s.longitude] as [number, number])]
    : matches.map((s) => [s.latitude, s.longitude] as [number, number])

  return (
    <div className="atlas-shelters">
      <header className="atlas-dashboard-heading">
        <div>
          <h1 className="atlas-dashboard-title">{t('shelters.title')}</h1>
          <LocationLine area={area} homeArea={homeArea} from={from} onBack={() => homeArea && setAreaId(homeArea.id)} />
        </div>
        <AreaPicker areas={areas} areaId={areaId} onChange={(id) => {
          setFocusedId(null)
          setAreaId(id)
        }} />
      </header>

      {error && <Banner tone="error">{t('risk.areasFailed')}</Banner>}
      {!loading && !error && !area && <p>{t('risk.noAreas')}</p>}
      {(loading || (area && !fresh)) && <p role="status" className="atlas-risk-loading">{t('common.loading')}</p>}
      {fresh && 'failed' in fresh && (
        <Banner tone="error">
          {t('shelters.loadFailed')}{' '}
          <button type="button" className="atlas-alert-link-button" onClick={() => setAttempt((value) => value + 1)}>{t('risk.retry')}</button>
        </Banner>
      )}

      {area && fresh && 'shelters' in fresh && (
        <>
          <div className="atlas-shelter-toolbar">
            <div className="atlas-segmented" role="group" aria-label={t('shelters.view')}>
              <button type="button" aria-pressed={mode === 'nearest'} onClick={() => switchMode('nearest')}>{t('shelters.nearest')}</button>
              <button type="button" aria-pressed={mode === 'all'} onClick={() => switchMode('all')}>{t('shelters.allIslamabad', { count: all.length })}</button>
            </div>
            <label className="atlas-check">
              <input type="checkbox" checked={openOnly} onChange={(event) => setOpenOnly(event.target.checked)} />
              {t('shelters.openOnly', { count: openCount })}
            </label>
          </div>

          <div className="atlas-shelter-grid">
            <section aria-labelledby="shelter-map-title" className="atlas-shelter-map-section">
              <div className="atlas-shelter-map-heading">
                <h2 id="shelter-map-title" ref={mapHeading} tabIndex={-1}>{t(mode === 'nearest' ? 'shelters.mapNearest' : 'shelters.mapAll')}</h2>
                {focused && <button type="button" className="atlas-alert-link-button" onClick={() => setFocusedId(null)}>{t('shelters.showAllOnMap')}</button>}
              </div>
              <MapContainer center={[area.latitude, area.longitude]} zoom={14} className="atlas-shelter-map" scrollWheelZoom={false}>
                <TileLayer url={TILE_URL} attribution={ATTRIBUTION} />
                <MapFrame points={framePoints} focus={focused ? [focused.latitude, focused.longitude] : null} />
                {origin && (
                  <CircleMarker center={[origin.lat, origin.lon]} radius={from ? 8 : 6}
                    pathOptions={from ? { color: '#ffffff', weight: 3, fillColor: '#1a73e8', fillOpacity: 1 } : { color: '#155574', weight: 2, dashArray: '3 3', fillOpacity: 0.1 }}>
                    <Tooltip permanent direction="top" offset={[0, -8]} className="fw-you-label">{t(from ? 'shelters.you' : 'shelters.sectorCentre')}</Tooltip>
                  </CircleMarker>
                )}
                {mode === 'nearest'
                  ? nearestShelters.map((shelter, index) => (
                    <Marker key={shelter.id} position={[shelter.latitude, shelter.longitude]} icon={pinIcon(shelter.status, String(index + 1), shelter.id === focusedId)}>
                      <Popup><ShelterCard shelter={shelter} from={from} origin={origin} areas={areas} compact /></Popup>
                    </Marker>
                  ))
                  : <ClusteredPins shelters={matches} from={from} origin={origin} areas={areas} focusedId={focusedId} />}
              </MapContainer>
              <Legend />
            </section>

            <section aria-labelledby="shelter-list-title">
              {mode === 'nearest' ? (
                <>
                  <h2 id="shelter-list-title">{t(from ? 'shelters.closestToYou' : 'shelters.closestToCentre', { sector: areaLabel(area, t) })}</h2>
                  {!nearestShelters.length && <p>{t(openOnly ? 'shelters.noneOpen' : 'shelters.empty')}</p>}
                  <ol className="atlas-shelter-list">
                    {nearestShelters.map((shelter, index) => (
                      <li key={shelter.id}><ShelterCard shelter={shelter} number={index + 1} from={from} origin={origin} areas={areas} onShow={() => showOnMap(shelter)} /></li>
                    ))}
                  </ol>
                  {shown.length > NEAREST_COUNT && (
                    <button type="button" className="atlas-alert-link-button" onClick={() => switchMode('all')}>{t('shelters.seeAll', { count: all.length })}</button>
                  )}
                </>
              ) : (
                <>
                  <h2 id="shelter-list-title">{t('shelters.allTitle')}</h2>
                  <label className="atlas-search">
                    <span>{t('shelters.search')}</span>
                    <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('shelters.searchHint')} />
                  </label>
                  <p className="atlas-shelter-note" role="status">{t('shelters.showing', { count: matches.length })}</p>
                  {groups.map(([sectorId, items]) => {
                    const sector = areas.find((item) => item.id === sectorId)
                    return (
                      <details key={sectorId} className="atlas-sector-group" open={Boolean(search) || sectorId === area.id}>
                        <summary><span>{sector ? areaLabel(sector, t) : sectorId}</span><small>{t('shelters.count', { count: items.length })}</small></summary>
                        <ul className="atlas-shelter-list">
                          {items.map((shelter) => (
                            <li key={shelter.id}><ShelterCard shelter={shelter} from={from} origin={origin} areas={areas} onShow={() => showOnMap(shelter)} /></li>
                          ))}
                        </ul>
                      </details>
                    )
                  })}
                </>
              )}
            </section>
          </div>

          <p className="atlas-shelter-note">{t('shelters.beforeTravel')}</p>
          <TechnicalDetails
            values={[
              ...(located ? [
                { label: t('tech.yourPosition'), value: `${located.lat.toFixed(4)}, ${located.lon.toFixed(4)}` },
                { label: t('tech.locationSource'), value: t(location.status === 'ready' && location.source === 'demo' ? 'tech.demoLocation' : 'tech.deviceLocation') },
              ] : []),
              ...(homeArea ? [{ label: t('tech.nearestSector'), value: areaLabel(homeArea, t) }] : []),
              { label: t('tech.distancesFrom'), value: from ? t('tech.fromYou') : t('tech.fromCentre', { sector: areaLabel(area, t) }) },
              { label: t('tech.sheltersListed'), value: all.length },
            ]}
            sources={[OSM]}
            method={t('tech.locationMethod')}
          />
        </>
      )}
    </div>
  )
}
