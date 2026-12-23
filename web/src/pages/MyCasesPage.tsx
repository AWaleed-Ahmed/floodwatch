import 'leaflet/dist/leaflet.css'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CircleMarker, MapContainer, TileLayer, Tooltip } from 'react-leaflet'
import { areaPlaceLabel } from '../api/areaLabel'
import { ApiError, api } from '../api/client'
import { useAuth } from '../api/session'
import type { Incident, ResponseProgress } from '../api/types'
import { Banner } from '../components/Banner'
import { DashIcon } from '../components/DashIcon'
import { DirectionsMenu } from '../components/Directions'
import { IncidentSupplies } from '../components/IncidentSupplies'
import { useSelectedArea } from '../hooks/useSelectedArea'
import type { TeamCases } from '../hooks/useTeamCases'
import { incidentProgress } from '../lib/incidentProgress'
import { nearest, useUserLocation, type Point } from '../lib/location'
import { displayPhone } from '../lib/phone'

const tileUrl = import.meta.env.VITE_OSM_TILE_URL ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const attribution = import.meta.env.VITE_OSM_ATTRIBUTION ?? '© OpenStreetMap contributors'
const steps: ResponseProgress[] = ['ON_THE_WAY', 'ARRIVED']
const recentClosed = 5

function CaseMap({ incident, from }: { incident: Incident; from: Point | null }) {
  const { t } = useTranslation()
  return (
    <div className="fw-case-map" dir="ltr">
      <MapContainer center={[incident.latitude, incident.longitude]} zoom={14} scrollWheelZoom={false} className="fw-case-map-canvas">
        <TileLayer url={tileUrl} attribution={attribution} />
        {from && (
          <CircleMarker center={[from.lat, from.lon]} radius={7} pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#1d4ed8', fillOpacity: 1 }}>
            <Tooltip>{t('myCases.you')}</Tooltip>
          </CircleMarker>
        )}
        <CircleMarker center={[incident.latitude, incident.longitude]} radius={12} pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#b91c1c', fillOpacity: 1 }}>
          <Tooltip permanent direction="top" offset={[0, -12]}>{t('myCases.goHere')}</Tooltip>
        </CircleMarker>
      </MapContainer>
    </div>
  )
}

function CaseSteps({ incident, busy, onStep, onResolve }: {
  incident: Incident
  busy: boolean
  onStep: (step: ResponseProgress) => void
  onResolve: () => void
}) {
  const { t } = useTranslation()
  const [confirming, setConfirming] = useState(false)
  const progress = incidentProgress(incident)
  const reached = progress ? steps.indexOf(progress) : -1

  if (confirming) {
    return (
      <div className="fw-case-confirm" role="group" aria-label={t('myCases.resolve')}>
        <p>{t('incidents.resolveConfirm')} {t('incidents.releaseSupplies')}</p>
        <div>
          <button type="button" className="fw-case-step" data-next="true" disabled={busy} onClick={onResolve}>{t('incidents.confirmResolve')}</button>
          <button type="button" className="fw-case-step" disabled={busy} onClick={() => setConfirming(false)}>{t('myCases.notYet')}</button>
        </div>
      </div>
    )
  }
  return (
    <div className="fw-case-steps" role="group" aria-label={t('myCases.steps')}>
      {steps.map((step, index) => {
        const done = index <= reached
        return (
          <button key={step} type="button" className="fw-case-step" data-done={done || undefined} data-next={index === reached + 1 || undefined}
            disabled={busy || done} onClick={() => onStep(step)}>
            {done && <DashIcon name="check" size={20} />}
            {t('myCases.step.' + step)}
          </button>
        )
      })}
      <button type="button" className="fw-case-step" data-next={reached === steps.length - 1 || undefined} disabled={busy}
        onClick={() => setConfirming(true)}>{t('myCases.resolve')}</button>
    </div>
  )
}

/** The field responder's own screen: where to go, who needs help, and three buttons to report progress. */
export function MyCasesPage({ team }: { team: TeamCases }) {
  const { t, i18n } = useTranslation()
  const { session } = useAuth()
  const { areas } = useSelectedArea()
  const location = useUserLocation()
  const from = location.status === 'ready' ? location.point : null
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ key: string; error?: boolean } | null>(null)
  const dateFormat = new Intl.DateTimeFormat(i18n.language === 'ur' ? 'ur-PK' : 'en-PK', { timeZone: 'Asia/Karachi', dateStyle: 'medium', timeStyle: 'short' })

  const active = (team.cases ?? []).filter((item) => item.status === 'ASSIGNED')
  const closed = (team.cases ?? []).filter((item) => item.status === 'RESOLVED').slice(0, recentClosed)
  /* A case that has just arrived never replaces the one on screen, so nobody reports a step on the wrong case. */
  const incident = active.find((item) => item.id === selectedId) ?? active.find((item) => !team.fresh.includes(item.id)) ?? active[0] ?? null
  const place = (item: Incident) => {
    const area = nearest({ lat: item.latitude, lon: item.longitude }, areas)
    return area ? areaPlaceLabel(area, t) : null
  }
  const phone = displayPhone(incident?.helpRequest?.phone)

  async function send(change: () => Promise<Incident>, done: string) {
    if (busy) return
    setBusy(true)
    setNotice(null)
    try {
      team.replace(await change())
      setNotice({ key: done })
    } catch (error) {
      const outdated = error instanceof ApiError && [403, 404, 409].includes(error.status)
      if (outdated) team.refresh()
      setNotice({ key: outdated ? 'outdated' : 'failed', error: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="atlas-enter fw-cases">
      <header className="fw-cases-head">
        <h1>{t('nav.my-cases')}</h1>
        <p>{t('myCases.intro')}</p>
      </header>

      <div aria-live="polite">
        {team.fresh.length > 0 && (
          <div className="fw-case-new">
            <DashIcon name="bell" size={22} />
            <p>{t('myCases.newCase', { count: team.fresh.length })}</p>
            <button type="button" onClick={() => {
              setSelectedId(team.fresh[0])
              setNotice(null)
              team.dismissFresh()
            }}>{t('myCases.show')}</button>
          </div>
        )}
        {notice && <Banner tone={notice.error ? 'error' : 'info'}>{t('myCases.' + notice.key)}</Banner>}
      </div>
      {team.failed && <Banner tone="warn">{t(team.cases ? 'myCases.offline' : 'myCases.loadFailed')}</Banner>}
      {!team.cases && !team.failed && <p role="status">{t('common.loading')}</p>}

      {team.cases && !incident && (
        <section className="fw-card fw-case-empty">
          <h2>{t('myCases.emptyTitle')}</h2>
          <p>{t(session?.teamId === null ? 'myCases.noTeam' : 'myCases.empty')}</p>
        </section>
      )}

      {active.length > 1 && (
        <ul className="fw-case-picker" aria-label={t('myCases.choose')}>
          {active.map((item) => (
            <li key={item.id}>
              <button type="button" aria-pressed={item.id === incident?.id} onClick={() => {
                setSelectedId(item.id)
                setNotice(null)
                if (team.fresh.includes(item.id)) team.dismissFresh()
              }}>
                <strong dir="auto">{item.title}</strong>
                <span><bdi>{place(item)}</bdi></span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {incident && (
        <article className="fw-card fw-case" aria-labelledby="case-title">
          <div className="fw-case-where">
            <CaseMap key={incident.id} incident={incident} from={from} />
            <DirectionsMenu shelter={incident} from={from} />
          </div>
          <div className="fw-case-body">
            <div>
              <p className="fw-case-type">{t('incidents.type.' + incident.type)}</p>
              <h2 id="case-title" dir="auto">{incident.title}</h2>
              {place(incident) && <p className="fw-case-place"><bdi>{place(incident)}</bdi></p>}
            </div>
            <dl className="fw-case-facts">
              {incident.helpRequest && <>
                <div><dt>{t('myCases.people')}</dt><dd>{t('helpRequest.peopleCount', { count: incident.helpRequest.people })}</dd></div>
                <div><dt>{t('myCases.need')}</dt><dd>{t('helpRequest.need.' + incident.helpRequest.need)}</dd></div>
              </>}
              <div><dt>{t('incidents.reportedAt')}</dt><dd><time dateTime={incident.createdAt}>{dateFormat.format(new Date(incident.createdAt))} · <bdi>PKT</bdi></time></dd></div>
              {phone && <div><dt>{t('relief.phone')}</dt><dd><a href={'tel:' + phone.replace(/[^\d+]/g, '')}><bdi>{phone}</bdi></a></dd></div>}
            </dl>
            {incident.description && <p className="fw-case-note" dir="auto">{incident.description}</p>}
            <section className="fw-case-supplies">
              <h3>{t('myCases.supplies')}</h3>
              <IncidentSupplies key={incident.id} incidentId={incident.id} />
            </section>
            <CaseSteps key={incident.id} incident={incident} busy={busy}
              onStep={(step) => void send(() => api.reportProgress(incident.id, incident.version, step), 'reported.' + step)}
              onResolve={() => void send(() => api.changeIncident(incident.id, incident.version, 'RESOLVED'), 'closed')} />
          </div>
        </article>
      )}

      {closed.length > 0 && (
        <details className="fw-card fw-case-closed">
          <summary>{t('myCases.recent')}</summary>
          <ul>
            {closed.map((item) => (
              <li key={item.id}><span dir="auto">{item.title}</span> <time dateTime={item.updatedAt}>{dateFormat.format(new Date(item.updatedAt))} · <bdi>PKT</bdi></time></li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
