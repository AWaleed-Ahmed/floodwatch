import 'leaflet/dist/leaflet.css'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { forecastDrill } from '../lib/floodDecision'
import { CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { areaPlaceLabel } from '../api/areaLabel'
import { ApiError, api } from '../api/client'
import type { HelpNeed, HelpRequestSummary } from '../api/types'
import { CityAreaPicker } from '../components/AreaPicker'
import { SelectDropdown } from '../components/SelectDropdown'
import { AtlasArrow } from '../components/AtlasUtility'
import { Banner } from '../components/Banner'
import { HelpTracking } from '../components/HelpTracking'
import { useSelectedArea } from '../hooks/useSelectedArea'
import { nearest } from '../lib/location'
import { slowNetwork } from '../lib/network'
import { isMeaningfulText } from '../lib/textCheck'

const needs: HelpNeed[] = ['RESCUE', 'MEDICAL', 'SUPPLIES', 'SHELTER']
const tileUrl = import.meta.env.VITE_OSM_TILE_URL ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const attribution = import.meta.env.VITE_OSM_ATTRIBUTION ?? '© OpenStreetMap contributors'
type Point = [number, number]

function allowed([lat, lon]: Point) {
  return lat >= 23.5 && lat <= 37.1 && lon >= 60.8 && lon <= 77.9
}

function Pin({
  point,
  centerToken,
  disabled,
  choose,
}: {
  point: Point | null
  centerToken: number
  disabled: boolean
  choose: (point: Point) => void
}) {
  const map = useMap()
  const lat = point?.[0] ?? null
  const lon = point?.[1] ?? null
  const lastToken = useRef(0)

  useMapEvents({
    click: ({ latlng }) => {
      if (!disabled) choose([latlng.lat, latlng.lng])
    },
  })

  useEffect(() => {
    if (lat === null || lon === null) return
    const target: Point = [lat, lon]
    if (centerToken !== lastToken.current) {
      lastToken.current = centerToken
      map.setView(target, Math.max(map.getZoom(), 13))
      return
    }
    if (!map.getBounds().contains(target)) {
      map.setView(target, 13)
    }
  }, [lat, lon, centerToken, map])

  if (lat === null || lon === null) return null
  return (
    <CircleMarker
      center={[lat, lon]}
      radius={9}
      pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#0f766e', fillOpacity: 0.95 }}
    />
  )
}

export function HelpRequestPage() {
  const { t } = useTranslation()
  const [search] = useSearchParams()
  const forecastPractice = search.get('practice') === 'forecast'
  const { areas, areaId } = useSelectedArea()
  const [latest, setLatest] = useState<HelpRequestSummary | null | undefined>(undefined)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ key: string; error?: boolean } | null>(null)
  const [locating, setLocating] = useState(false)
  const [pickedAreaId, setPickedAreaId] = useState<string | null>(null)
  const [customLocation, setCustomLocation] = useState<{ point: Point; source: 'map' | 'gps' } | null>(null)
  const [mapFocusToken, setMapFocusToken] = useState(0)

  const effectiveAreaId = pickedAreaId ?? areaId
  const selectedArea = areas.find((item) => item.id === effectiveAreaId) ?? null
  const selectedAreaPoint: Point | null =
    selectedArea && allowed([selectedArea.latitude, selectedArea.longitude])
      ? [selectedArea.latitude, selectedArea.longitude]
      : null
  const point: Point | null = customLocation?.point ?? (forecastPractice ? null : selectedAreaPoint)
  const placeLabel = selectedArea ? areaPlaceLabel(selectedArea, t) : null
  const active = latest && latest.status !== 'RESOLVED'

  useEffect(() => {
    if (busy) return
    let current = true
    let timer: ReturnType<typeof setTimeout> | undefined
    async function refresh() {
      try {
        const request = await api.myHelpRequest()
        if (!current) return
        setLatest(request ?? null)
        setFailed(false)
      } catch {
        if (current) setFailed(true)
      } finally {
        if (current) timer = setTimeout(() => void refresh(), 30_000)
      }
    }
    void refresh()
    return () => { current = false; clearTimeout(timer) }
  }, [attempt, busy])

  function handleAreaChange(nextId: string) {
    setPickedAreaId(nextId)
    setCustomLocation(null)
    setMapFocusToken((value) => value + 1)
    setNotice(null)
  }

  function choosePoint(coordinates: Point, source: 'map' | 'gps') {
    if (!allowed(coordinates)) {
      setNotice({ key: 'outside', error: true })
      return
    }
    setCustomLocation({ point: coordinates, source })
    if (areas.length > 0) {
      const closest = nearest({ lat: coordinates[0], lon: coordinates[1] }, areas)
      if (closest) setPickedAreaId(closest.id)
    }
    if (source === 'gps') {
      setMapFocusToken((value) => value + 1)
    }
    setNotice(null)
  }

  function resetToArea() {
    setCustomLocation(null)
    setMapFocusToken((value) => value + 1)
    setNotice(null)
  }

  function locate() {
    if (!navigator.geolocation) {
      setNotice({ key: 'locationFailed', error: true })
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      choosePoint([coords.latitude, coords.longitude], 'gps')
      setLocating(false)
    }, () => {
      setNotice({ key: 'locationFailed', error: true })
      setLocating(false)
    }, { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 })
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || locating || active || failed || latest === undefined || !point) return
    const form = new FormData(event.currentTarget)
    const note = String(form.get('note') ?? '')
    if (!isMeaningfulText(note, { allowEmpty: true })) {
      setNotice({ key: 'invalidNote', error: true })
      return
    }
    setNotice(null)
    setBusy(true)
    try {
      const request = await api.requestHelp({
        latitude: point[0], longitude: point[1], people: Number(form.get('people')),
        need: form.get('need') as HelpNeed, note,
        phone: forecastPractice ? '' : String(form.get('phone') ?? '').trim(),
      })
      setLatest(request)
      setNotice({ key: 'received' })
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0
      setNotice({ key: status === 409 ? 'alreadyOpen' : status === 429 ? 'limit' : status === 400 ? 'checkForm' : 'sendFailed', error: true })
    } finally {
      setBusy(false)
    }
  }

  let locationSummary: string | null = null
  if (customLocation?.source === 'map') {
    locationSummary = placeLabel ? t('helpRequest.pinnedNear', { place: placeLabel }) : t('helpRequest.pinnedOnMap')
  } else if (customLocation?.source === 'gps') {
    locationSummary = placeLabel ? t('helpRequest.gpsNear', { place: placeLabel }) : t('helpRequest.usingGps')
  } else if (placeLabel) {
    locationSummary = t('helpRequest.selectedPlace', { place: placeLabel })
  }

  const disabled = busy || locating || failed

  return (
    <div className="atlas-relief atlas-help-request">
      <section className="fw-dash-hero fw-help-hero" aria-labelledby="help-page-title">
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
            <span className="fw-hero-risk-pill" data-level="MEDIUM">
              <span>{t('nav.request-help')}</span>
            </span>
            <h1 id="help-page-title" className="fw-dash-hero-title">{t('nav.request-help')}</h1>
            <p className="fw-dash-hero-location fw-page-hero-sub">{t('helpRequest.intro')}</p>
          </div>
          <a href="tel:1122" className="atlas-safety-emergency">
            <span>
              <strong>{t('menu.call')}</strong>
              <small>{t('safety.emergencyAction')} <AtlasArrow /></small>
            </span>
          </a>
        </div>
      </section>
      <Banner tone="warn">{t('helpRequest.demo')}</Banner>
    {forecastPractice && <Banner tone="info">{t('floodDecision.drillHelp')}</Banner>}
      {notice && <Banner tone={notice.error ? 'error' : 'info'}>{t('helpRequest.' + notice.key)}</Banner>}
      {failed && <Banner tone="error">{t('helpRequest.loadFailed')}{' '}
        <button type="button" className="atlas-alert-link-button" onClick={() => setAttempt((value) => value + 1)}>{t('risk.retry')}</button>
      </Banner>}
      {latest === undefined && !failed && <p role="status" className="atlas-incident-note">{t('common.loading')}</p>}
      {latest && <HelpTracking request={latest} onRefresh={() => setAttempt((value) => value + 1)} />}
      {!active && latest !== undefined && (
        <div className="fw-help-layout">
          <section className="atlas-relief-section fw-help-form-panel" aria-labelledby="help-form-title">
            <h2 id="help-form-title">{t('helpRequest.formTitle')}</h2>
            <p>{t('helpRequest.locationHelp')}</p>
            <form className="fw-help-form" onSubmit={send} aria-busy={busy}>
              <fieldset disabled={disabled}>
                <div className="fw-help-location-field">
                  {forecastPractice ? (
                    <button className="atlas-incident-secondary" type="button" onClick={() => choosePoint([Number(forecastDrill.latitude), Number(forecastDrill.longitude)], 'map')} disabled={disabled}>
                      {t('floodDecision.usePracticePoint')}
                    </button>
                  ) : <CityAreaPicker
                    areas={areas}
                    areaId={effectiveAreaId}
                    onChange={handleAreaChange}
                    className="fw-help-city-picker"
                    disabled={disabled}
                  />}
                  {point && locationSummary && (
                    <p className="fw-help-location-summary" role="status">{locationSummary}</p>
                  )}
                </div>
                <div className="fw-help-field-row">
                  <label>
                    <span>{t('helpRequest.people')}</span>
                    <input type="number" name="people" step={1} min={1} max={50} required />
                  </label>
                  <SelectDropdown
                    label={t('helpRequest.needLabel')}
                    name="need"
                    required
                    placeholder={t('helpRequest.chooseNeed')}
                    disabled={disabled}
                    options={needs.map((need) => ({ value: need, label: t('helpRequest.need.' + need) }))}
                  />
                </div>
                {!forecastPractice && <label>
                  <span>{t('helpRequest.phone')}</span>
                  <input name="phone" type="tel" maxLength={20} dir="ltr" />
                </label>}
                <label>
                  <span>{t('helpRequest.note')}</span>
                  <textarea name="note" maxLength={500} rows={3} />
                </label>
                <button className="atlas-primary fw-help-submit" type="submit" disabled={!point || disabled}>
                  <span>{t(busy ? 'common.loading' : 'helpRequest.send')}</span>
                  <span className="atlas-primary-icon"><AtlasArrow /></span>
                </button>
              </fieldset>
            </form>
          </section>

          <section className="atlas-relief-section fw-help-map-panel" aria-labelledby="help-map-title">
            <div className="fw-help-map-head">
              <div>
                <h2 id="help-map-title">{t('helpRequest.mapTitle')}</h2>
                <p>{t('helpRequest.mapHint')}</p>
              </div>
              <div className="fw-help-map-actions">
                {!forecastPractice && <button className="atlas-incident-secondary" type="button" onClick={locate} disabled={disabled}>
                  {t(locating ? 'common.loading' : 'helpRequest.gps')}
                </button>}
                {!forecastPractice && customLocation && selectedArea && (
                  <button className="atlas-incident-secondary" type="button" onClick={resetToArea} disabled={disabled}>
                    {t('helpRequest.resetArea')}
                  </button>
                )}
              </div>
            </div>
            <div id="help-map" className="fw-help-map" dir="ltr">
              <MapContainer
                center={point ?? [30.3753, 69.3451]}
                zoom={point ? 13 : 6}
                className="fw-help-map-canvas"
              >
                <TileLayer url={tileUrl} attribution={attribution} />
                <Pin
                  point={point}
                  centerToken={mapFocusToken}
                  disabled={disabled}
                  choose={(coordinates) => { if (!forecastPractice) choosePoint(coordinates, 'map') }}
                />
              </MapContainer>
            </div>
            <p className="fw-help-map-caption">
              {customLocation
                ? t('helpRequest.mapFooterPin')
                : placeLabel
                  ? t('helpRequest.mapFooterArea', { place: placeLabel })
                  : t('helpRequest.mapFooterEmpty')}
            </p>
          </section>
        </div>
      )}
    </div>
  )
}
