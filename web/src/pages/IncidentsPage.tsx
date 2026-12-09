import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { ApiError, api } from '../api/client'
import { useAuth } from '../api/session'
import type { Allocation, Incident, IncidentStatus, IncidentType, ResponseTeam, Supply } from '../api/types'
import { SelectChevron } from '../components/AreaPicker'
import { AtlasArrow } from '../components/AtlasUtility'
import { Banner } from '../components/Banner'
import { DirectionsMenu } from '../components/Directions'
import { useUserLocation, type Point } from '../lib/location'
import { slowNetwork } from '../lib/network'

const statuses: IncidentStatus[] = ['OPEN', 'ASSIGNED', 'RESOLVED']
const incidentTypes: IncidentType[] = ['FLOODED_ROAD', 'RESCUE_NEEDED', 'SHELTER_FULL', 'OTHER']

function IncidentIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m12 3 9 17H3l9-17Z" />
      <path d="M12 9v5m0 3h.01" />
    </svg>
  )
}

function IncidentSupplies({ incidentId }: { incidentId: string }) {
  const { t, i18n } = useTranslation()
  const [data, setData] = useState<{ allocations: Allocation[]; supplies: Supply[] } | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [attempt, setAttempt] = useState(0)
  const number = new Intl.NumberFormat(i18n.language === 'ur' ? 'ur-PK' : 'en-PK')

  useEffect(() => {
    let current = true
    void Promise.all([api.allocations(incidentId), api.supplies()]).then(([allocations, supplies]) => {
      if (!current) return
      setData({ allocations, supplies })
      setStatus('ready')
    }).catch(() => { if (current) setStatus('failed') })
    return () => { current = false }
  }, [incidentId, attempt])

  return (
    <>
      {status === 'loading' && <p role="status" className="atlas-incident-note">{t('common.loading')}</p>}
      {status === 'failed' && <Banner tone="error">{t('incidents.suppliesFailed')}</Banner>}
      {status === 'ready' && data && (data.allocations.length ? (
        <ul className="atlas-incident-supply-list">
          {data.allocations.map((allocation) => {
            const supply = data.supplies.find((item) => item.id === allocation.supplyId)
            return (
              <li key={allocation.id}>
                <div><bdi>{supply?.item ?? t('relief.unknownSupply')}</bdi> · <bdi>{number.format(allocation.quantity)} {supply?.unit}</bdi></div>
                <span>{t('relief.allocationStatus.' + allocation.status)}</span>
              </li>
            )
          })}
        </ul>
      ) : <p className="atlas-incident-note">{t('incidents.noSupplies')}</p>)}
      {status !== 'loading' && (
        <button type="button" className="atlas-alert-link-button" onClick={() => {
          setStatus('loading')
          setAttempt((value) => value + 1)
        }}>{t('incidents.refreshSupplies')}</button>
      )}
    </>
  )
}

function IncidentCard({ incident, teams, from, formatDate, canWrite, isAdmin, busy, onChange }: {
  incident: Incident
  teams: ResponseTeam[] | null
  from: Point | null
  formatDate: (value: string) => string
  canWrite: boolean
  isAdmin: boolean
  busy: boolean
  onChange: (status: IncidentStatus, team?: string) => void
}) {
  const { t } = useTranslation()
  const [suppliesOpen, setSuppliesOpen] = useState(false)
  const active = incident.status !== 'RESOLVED'
  const assignable = teams?.filter((team) => team.id !== incident.assignedTeamId)
  const teamName = (id: string) => teams?.find((team) => team.id === id)?.name ?? id
  const statusName = (status: IncidentStatus) => t('incidents.status.' + status)

  return (
    <li className="atlas-incident-card">
      <article>
        <div className="atlas-incident-card-head">
          <div>
            <p>{t('incidents.type.' + incident.type)}</p>
            <h3 dir="auto">{incident.title}</h3>
          </div>
          <span className="atlas-incident-status" data-status={incident.status}>{statusName(incident.status)}</span>
        </div>
        {incident.description && <p className="atlas-incident-description" dir="auto">{incident.description}</p>}
        {incident.helpRequest && (
          <p className="atlas-incident-note">
            {t('helpRequest.citizen')} · {t('helpRequest.need.' + incident.helpRequest.need)} · {t('helpRequest.peopleCount', { count: incident.helpRequest.people })}
            {incident.helpRequest.phone && <> · {t('relief.phone')}: <bdi>{incident.helpRequest.phone}</bdi></>}
          </p>
        )}
        <dl className="atlas-incident-meta">
          <div><dt>{t('incidents.team')}</dt><dd>{incident.assignedTeamId ? <bdi>{teamName(incident.assignedTeamId)}</bdi> : t('incidents.unassigned')}</dd></div>
          <div><dt>{t('incidents.reportedAt')}</dt><dd><time dateTime={incident.createdAt}>{formatDate(incident.createdAt)} · <bdi>PKT</bdi></time></dd></div>
          <div><dt>{t('common.updated')}</dt><dd><time dateTime={incident.updatedAt}>{formatDate(incident.updatedAt)} · <bdi>PKT</bdi></time></dd></div>
          <div className="atlas-incident-directions">
            <DirectionsMenu shelter={incident} from={from} />
          </div>
        </dl>
        {incident.status !== 'OPEN' ? (
          <details className="atlas-incident-supplies" onToggle={(event) => setSuppliesOpen(event.currentTarget.open)}>
            <summary>{t('incidents.supplies')}</summary>
            {suppliesOpen && <IncidentSupplies key={incident.version} incidentId={incident.id} />}
            <Link className="atlas-auth-text-link" to={'/relief?' + new URLSearchParams({ incident: incident.id }) + '#relief-allocations'}>
              {t('incidents.viewRelief')} <AtlasArrow />
            </Link>
          </details>
        ) : (
          <p className="atlas-incident-empty-row">{t('incidents.noSuppliesShort')}</p>
        )}
        {incident.status === 'ASSIGNED' && incident.assignedTeamId ? (
          <Link className="atlas-auth-text-link atlas-incident-volunteer-link" to={'/relief?' + new URLSearchParams({ team: incident.assignedTeamId }) + '#relief-volunteers'}>
            {t('incidents.teamVolunteers')} <AtlasArrow />
          </Link>
        ) : (
          <p className="atlas-incident-empty-row">{t('incidents.noVolunteersShort')}</p>
        )}
        {canWrite && active && (
          <div className="atlas-incident-actions">
            {!!assignable?.length && (
              <form key={incident.version} onSubmit={(event) => {
                event.preventDefault()
                const team = String(new FormData(event.currentTarget).get('team') ?? '')
                if (team) onChange('ASSIGNED', team)
              }}>
                <label className="atlas-area-control">
                  <span>{t('incidents.chooseTeam')}</span>
                  <span className="atlas-select">
                    <select name="team" defaultValue="" required disabled={busy}>
                      <option value="" disabled>{t('incidents.chooseTeam')}</option>
                      {assignable.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
                    </select>
                    <SelectChevron />
                  </span>
                </label>
                <button className="atlas-incident-secondary" disabled={busy} type="submit">
                  {t(incident.assignedTeamId ? 'incidents.reassign' : 'incidents.assign')}
                </button>
              </form>
            )}
            {teams && !assignable?.length && <p className="atlas-note">{t('incidents.noTeams')}</p>}
            {(incident.status === 'ASSIGNED' || isAdmin) && (
              <details className="atlas-incident-resolution">
                <summary>{t(incident.status === 'OPEN' ? 'incidents.falseAlarm' : 'incidents.resolve')}</summary>
                <p>{t('incidents.resolveConfirm')}</p>
                {incident.status === 'ASSIGNED' && <p>{t('incidents.releaseSupplies')}</p>}
                <button type="button" disabled={busy} className="atlas-incident-secondary" onClick={() => onChange('RESOLVED')}>{t('incidents.confirmResolve')}</button>
              </details>
            )}
          </div>
        )}
        <details className="atlas-incident-history">
          <summary>{t('incidents.history', { count: incident.history.length })}</summary>
          <ol>
            {incident.history.map((event, index) => (
              <li key={index}>
                <time dateTime={event.changedAt}>{formatDate(event.changedAt)} · <bdi>PKT</bdi></time>
                <span>{event.from ? statusName(event.from) + ' / ' + statusName(event.to) : t('incidents.created')}</span>
                {event.teamId && <bdi>{teamName(event.teamId)}</bdi>}
                <bdi>{event.changedBy}</bdi>
              </li>
            ))}
          </ol>
        </details>
      </article>
    </li>
  )
}

export function IncidentsPage() {
  const { t, i18n } = useTranslation()
  const { session } = useAuth()
  const location = useUserLocation()
  const located = location.status === 'ready' ? location.point : null
  const isAdmin = session?.role === 'ADMIN'
  const canWrite = isAdmin || session?.role === 'RESPONDER'
  const [incidents, setIncidents] = useState<Incident[] | null>(null)
  const [teams, setTeams] = useState<ResponseTeam[] | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [readStatus, setReadStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [teamsFailed, setTeamsFailed] = useState(false)
  const [filter, setFilter] = useState<IncidentStatus | 'all'>('all')
  const [reportOpen, setReportOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ key: string; error?: boolean } | null>(null)
  const locale = i18n.language === 'ur' ? 'ur-PK' : 'en-PK'
  const dateFormat = new Intl.DateTimeFormat(locale, { timeZone: 'Asia/Karachi', dateStyle: 'medium', timeStyle: 'short' })

  useEffect(() => {
    let current = true
    void api.incidents().then((items) => {
      if (!current) return
      setIncidents(items)
      setReadStatus('ready')
    }).catch(() => { if (current) setReadStatus('failed') })
    void api.teams().then((items) => {
      if (!current) return
      setTeams(items)
      setTeamsFailed(false)
    }).catch(() => { if (current) setTeamsFailed(true) })
    return () => { current = false }
  }, [attempt])

  function refresh() {
    setReadStatus('loading')
    setAttempt((value) => value + 1)
  }

  async function report(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || readStatus === 'loading') return
    const form = new FormData(event.currentTarget)
    const title = String(form.get('title') ?? '').trim()
    const latitude = Number(form.get('latitude'))
    const longitude = Number(form.get('longitude'))
    if (title.length < 3 || title.length > 120 || !(latitude >= 23.5 && latitude <= 37.1 && longitude >= 60.8 && longitude <= 77.9)) {
      setNotice({ key: 'invalidReport', error: true })
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      const created = await api.reportIncident({
        title, latitude, longitude,
        type: form.get('type') as IncidentType,
        description: String(form.get('description') ?? ''),
      })
      setIncidents((previous) => [created, ...(previous ?? [])])
      setFilter('OPEN')
      setReportOpen(false)
      setNotice({ key: 'reported' })
    } catch (error) {
      const invalid = error instanceof ApiError && [400, 422].includes(error.status)
      setNotice({ key: invalid ? 'invalidReport' : 'reportFailed', error: true })
    } finally {
      setBusy(false)
    }
  }

  async function change(incident: Incident, status: IncidentStatus, team?: string) {
    if (busy || readStatus !== 'ready') return
    setBusy(true)
    setNotice(null)
    try {
      const next = await api.changeIncident(incident.id, incident.version, status, team)
      setIncidents((previous) => previous?.map((item) => item.id === next.id ? next : item) ?? null)
      if (filter !== 'all' && filter !== status) setFilter(status)
      setNotice({ key: 'changed' })
    } catch (error) {
      const refreshNeeded = error instanceof ApiError && [404, 409].includes(error.status)
      if (refreshNeeded) refresh()
      setNotice({ key: refreshNeeded ? 'conflict' : 'changeFailed', error: true })
    } finally {
      setBusy(false)
    }
  }

  const visible = (incidents ?? []).filter((item) => filter === 'all' || item.status === filter)
  const openCount = (incidents ?? []).filter((item) => item.status === 'OPEN').length
  const busyControls = busy || readStatus === 'loading'

  return (
    <div className="atlas-incidents">
      <section className="fw-dash-hero fw-incidents-hero" aria-labelledby="incidents-title">
        {!slowNetwork() && (
          <img
            src="/images/incidents-hero.jpg"
            srcSet="/images/incidents-hero-720.jpg 720w, /images/incidents-hero.jpg 1376w"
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
            <span className="fw-hero-risk-pill" data-level={incidents ? (openCount > 0 ? 'MEDIUM' : 'LOW') : 'unknown'}>
              <IncidentIcon />
              <span>
                {incidents
                  ? `${t('incidents.status.OPEN')}: ${openCount}`
                  : t('nav.incidents')}
              </span>
            </span>
            <h1 id="incidents-title" className="fw-dash-hero-title">{t('nav.incidents')}</h1>
            <p className="fw-dash-hero-location fw-incidents-hero-sub">{t('incidents.intro')}</p>
          </div>
          {canWrite && (
            <button
              type="button"
              className="fw-incidents-new-report"
              onClick={() => setReportOpen(!reportOpen)}
              aria-expanded={reportOpen}
              aria-controls="incident-report"
            >
              <span>{t(reportOpen ? 'incidents.closeReport' : 'incidents.newReport')}</span>
              <AtlasArrow />
            </button>
          )}
        </div>
      </section>
      {notice && <Banner tone={notice.error ? 'error' : 'info'}>{t('incidents.' + notice.key)}</Banner>}
      {reportOpen && canWrite && (
        <form className="atlas-incident-report" id="incident-report" onSubmit={report} aria-busy={busy}>
          <h2>{t('incidents.newReport')}</h2>
          <p className="atlas-incident-note">{t('incidents.locationHelp')}</p>
          <fieldset disabled={busyControls}>
            <label><span>{t('incidents.title')}</span><input name="title" minLength={3} maxLength={120} required /></label>
            <label className="atlas-area-control"><span>{t('incidents.category')}</span><span className="atlas-select">
              <select name="type" defaultValue="" required>
                <option value="" disabled>{t('incidents.chooseCategory')}</option>
                {incidentTypes.map((type) => <option value={type} key={type}>{t('incidents.type.' + type)}</option>)}
              </select><SelectChevron />
            </span></label>
            <label><span>{t('incidents.latitude')}</span><input name="latitude" type="number" min="23.5" max="37.1" step="any" required dir="ltr" /></label>
            <label><span>{t('incidents.longitude')}</span><input name="longitude" type="number" min="60.8" max="77.9" step="any" required dir="ltr" /></label>
            <label className="atlas-incident-full"><span>{t('incidents.description')}</span><textarea name="description" rows={3} maxLength={2000} /></label>
          </fieldset>
          <button className="atlas-primary" type="submit" disabled={busyControls}>
            <span>{t(busy ? 'incidents.saving' : 'incidents.submit')}</span><span className="atlas-primary-icon"><AtlasArrow /></span>
          </button>
        </form>
      )}
      <div className="atlas-incident-toolbar">
        <div className="atlas-incident-filters" role="group" aria-label={t('incidents.filter')}>
          {(['all', ...statuses] as const).map((status) => (
            <button key={status} type="button" aria-pressed={filter === status} onClick={() => setFilter(status)}>
              {t(status === 'all' ? 'incidents.all' : 'incidents.status.' + status)}
              {incidents && <span>{status === 'all' ? incidents.length : incidents.filter((item) => item.status === status).length}</span>}
            </button>
          ))}
        </div>
        <button type="button" className="atlas-alert-link-button" disabled={busyControls} onClick={refresh}>{t('incidents.refresh')}</button>
      </div>
      {readStatus === 'loading' && <p role="status" className="atlas-incident-note">{t('common.loading')}</p>}
      {readStatus === 'failed' && <Banner tone="error">{t(incidents ? 'incidents.refreshFailed' : 'incidents.loadFailed')}</Banner>}
      {teamsFailed && <Banner tone="warn">{t('incidents.teamsFailed')}</Banner>}
      {incidents && !visible.length && <p className="atlas-incident-note">{t('incidents.empty')}</p>}
      {!!visible.length && (
        <ul className="atlas-incident-list">
          {visible.map((incident) => (
            <IncidentCard key={incident.id} incident={incident} teams={teamsFailed ? null : teams} from={located} canWrite={canWrite} isAdmin={isAdmin}
              formatDate={(value) => dateFormat.format(new Date(value))} busy={busy || readStatus !== 'ready'}
              onChange={(status, team) => void change(incident, status, team)} />
          ))}
        </ul>
      )}
    </div>
  )
}
