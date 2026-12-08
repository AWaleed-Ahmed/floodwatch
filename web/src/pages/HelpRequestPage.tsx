import 'leaflet/dist/leaflet.css'
import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { ApiError, api } from '../api/client'
import type { HelpNeed, HelpRequestSummary } from '../api/types'
import { SelectChevron } from '../components/AreaPicker'
import { AtlasArrow } from '../components/AtlasUtility'
import { Banner } from '../components/Banner'
import { useSelectedArea } from '../hooks/useSelectedArea'
import { forecastDrill } from '../lib/floodDecision'

const needs: HelpNeed[] = ['RESCUE', 'MEDICAL', 'SUPPLIES', 'SHELTER']
const tileUrl = import.meta.env.VITE_OSM_TILE_URL ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const attribution = import.meta.env.VITE_OSM_ATTRIBUTION ?? '© OpenStreetMap contributors'
type Point = [number, number]

function allowed([lat, lon]: Point) {
  return lat >= 23.5 && lat <= 37.1 && lon >= 60.8 && lon <= 77.9
}

function Pin({ point, choose }: { point: Point | null; choose: (point: Point) => void }) {
  const map = useMap()
  useMapEvents({ click: ({ latlng }) => choose([latlng.lat, latlng.lng]) })
  // Recenter only when the selected point is outside the visible map.
  useEffect(() => {
    if (point && !map.getBounds().contains(point)) map.setView(point, 12)
  }, [point, map])
  return point && <CircleMarker center={point} radius={9} pathOptions={{ color: '#0f766e', fillOpacity: 0.9 }} />
}

export function HelpRequestPage() {
  const { t, i18n } = useTranslation()
  const [search] = useSearchParams()
  const forecastPractice = search.get('practice') === 'forecast'
  const { areas, areaId } = useSelectedArea()
  const area = areas.find((item) => item.id === areaId)
  const [latest, setLatest] = useState<HelpRequestSummary | null | undefined>(undefined)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ key: string; error?: boolean } | null>(null)
  const [mapOpen, setMapOpen] = useState(false)
  const [locating, setLocating] = useState(false)
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')
  const coordinates: Point = [Number(latitude), Number(longitude)]
  const point = latitude.trim() && longitude.trim() && allowed(coordinates) ? coordinates : null
  const active = latest && latest.status !== 'RESOLVED'
  const format = new Intl.DateTimeFormat(i18n.language === 'ur' ? 'ur-PK' : 'en-PK', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi',
  })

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

  function choose(coordinates: Point) {
    if (!allowed(coordinates)) {
      setNotice({ key: 'outside', error: true })
      return
    }
    setLatitude(coordinates[0].toFixed(6))
    setLongitude(coordinates[1].toFixed(6))
    setNotice(null)
  }

  function locate() {
    if (!navigator.geolocation) {
      setNotice({ key: 'locationFailed', error: true })
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      choose([coords.latitude, coords.longitude])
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
    setNotice(null)
    setBusy(true)
    try {
      const request = await api.requestHelp({
        latitude: point[0], longitude: point[1], people: Number(form.get('people')),
        need: form.get('need') as HelpNeed, note: String(form.get('note') ?? ''),
        phone: String(form.get('phone') ?? '').trim(),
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

  return (
    <div className="atlas-relief atlas-help-request">
      <header className="atlas-dashboard-heading">
        <div><h1 className="atlas-dashboard-title">{t('nav.request-help')}</h1><p className="atlas-alerts-intro">{t('helpRequest.intro')}</p></div>
        <a className="atlas-incident-secondary" href="tel:1122">{t('menu.call')} <AtlasArrow diagonal /></a>
      </header>
      <Banner tone="warn">{t('helpRequest.demo')}</Banner>
      {forecastPractice && <Banner tone="info">{t('floodDecision.drillHelp')}</Banner>}
      {notice && <Banner tone={notice.error ? 'error' : 'info'}>{t('helpRequest.' + notice.key)}</Banner>}
      {failed && <Banner tone="error">{t('helpRequest.loadFailed')}{' '}
        <button type="button" className="atlas-alert-link-button" onClick={() => setAttempt((value) => value + 1)}>{t('risk.retry')}</button>
      </Banner>}
      {latest === undefined && !failed && <p role="status" className="atlas-incident-note">{t('common.loading')}</p>}
      {latest && (
        <section className="atlas-relief-section" aria-labelledby="help-status">
          <div className="atlas-relief-row">
            <h2 id="help-status">{t('helpRequest.tracking')}</h2>
            <button type="button" className="atlas-alert-link-button" onClick={() => setAttempt((value) => value + 1)}>{t('helpRequest.refresh')}</button>
          </div>
          <p aria-live="polite"><strong>{t('helpRequest.status.' + latest.status)}</strong> · {t('helpRequest.need.' + latest.need)} · {t('helpRequest.peopleCount', { count: latest.people })}</p>
          <p>{t('helpRequest.reference')}: <bdi>{latest.id}</bdi></p>
          <p>{t('common.updated')}: <time dateTime={latest.updatedAt}>{format.format(new Date(latest.updatedAt))} · <bdi>PKT</bdi></time></p>
        </section>
      )}
      {!active && latest !== undefined && (
        <section className="atlas-relief-section" aria-labelledby="help-form-title">
          <h2 id="help-form-title">{t('helpRequest.formTitle')}</h2>
          <p>{t('helpRequest.locationHelp')}</p>
          <div className="atlas-risk-actions">
            {forecastPractice && <button className="atlas-incident-secondary" type="button" onClick={() => choose([Number(forecastDrill.latitude), Number(forecastDrill.longitude)])} disabled={busy || locating}>{t('floodDecision.usePracticePoint')}</button>}
            {!forecastPractice && <button className="atlas-incident-secondary" type="button" onClick={locate} disabled={busy || locating}>{t(locating ? 'common.loading' : 'helpRequest.gps')}</button>}
            <button className="atlas-incident-secondary" type="button" aria-expanded={mapOpen} aria-controls="help-map" onClick={() => setMapOpen(!mapOpen)} disabled={busy || locating}>
              {t(mapOpen ? 'helpRequest.closeMap' : 'helpRequest.map')}
            </button>
          </div>
          {mapOpen && (
            <div id="help-map" className="atlas-help-map" dir="ltr">
              <MapContainer center={point ?? (area ? [area.latitude, area.longitude] : [33.6, 72])} zoom={point || area ? 12 : 7} style={{ height: '100%' }}>
                <TileLayer url={tileUrl} attribution={attribution} />
                <Pin point={point} choose={(coordinates) => { if (!busy && !locating) choose(coordinates) }} />
              </MapContainer>
            </div>
          )}
          <form className="atlas-relief-tool" onSubmit={send} aria-busy={busy}>
            <fieldset disabled={busy || locating || failed}>
              <label>{t('incidents.latitude')}<input type="number" step="any" min={23.5} max={37.1} value={latitude} onChange={(event) => setLatitude(event.target.value)} required dir="ltr" /></label>
              <label>{t('incidents.longitude')}<input type="number" step="any" min={60.8} max={77.9} value={longitude} onChange={(event) => setLongitude(event.target.value)} required dir="ltr" /></label>
              <label>{t('helpRequest.people')}<input type="number" name="people" step={1} min={1} max={50} required /></label>
              <label className="atlas-area-control"><span>{t('helpRequest.needLabel')}</span><span className="atlas-select">
                <select name="need" defaultValue="" required>
                  <option value="" disabled>{t('helpRequest.chooseNeed')}</option>
                  {needs.map((need) => <option key={need} value={need}>{t('helpRequest.need.' + need)}</option>)}
                </select><SelectChevron />
              </span></label>
              <label>{t('helpRequest.note')}<textarea name="note" maxLength={500} rows={3} /></label>
              {!forecastPractice && <label>{t('helpRequest.phone')}<input name="phone" type="tel" maxLength={20} dir="ltr" /></label>}
              <button className="atlas-primary" type="submit" disabled={!point || busy || failed}>
                <span>{t(busy ? 'common.loading' : 'helpRequest.send')}</span><span className="atlas-primary-icon"><AtlasArrow /></span>
              </button>
            </fieldset>
          </form>
        </section>
      )}
    </div>
  )
}
