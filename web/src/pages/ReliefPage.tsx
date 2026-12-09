import { useEffect, useLayoutEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useSearchParams } from 'react-router'
import { ApiError, api } from '../api/client'
import { useAuth } from '../api/session'
import type { Allocation, Incident, ResponseTeam, Supply, Volunteer } from '../api/types'
import { SelectChevron } from '../components/AreaPicker'
import { AtlasArrow } from '../components/AtlasUtility'
import { Banner } from '../components/Banner'
import { slowNetwork } from '../lib/network'

const maximum = 1_000_000
const fields = ['supplies', 'allocations', 'volunteers', 'incidents', 'teams'] as const
type Section = typeof fields[number]
type Board = { supplies: Supply[]; allocations: Allocation[]; volunteers: Volunteer[]; incidents: Incident[]; teams: ResponseTeam[] }
const emptyBoard: Board = { supplies: [], allocations: [], volunteers: [], incidents: [], teams: [] }
const fieldText = (data: FormData, name: string) => String(data.get(name) ?? '').trim()

function SelectField({ label, name, children, required = false, value, initial, onChange }: {
  label: string; name: string; children: ReactNode; required?: boolean; value?: string; initial?: string; onChange?: (value: string) => void
}) {
  return (
    <label className="atlas-area-control"><span>{label}</span><span className="atlas-select">
      <select name={name} required={required} value={value} defaultValue={initial} onChange={onChange && ((event) => onChange(event.target.value))}>{children}</select>
      <SelectChevron />
    </span></label>
  )
}

function Action({ children }: { children: ReactNode }) {
  return <button type="submit" className="atlas-primary"><span>{children}</span><span className="atlas-primary-icon"><AtlasArrow /></span></button>
}

function ReliefIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m3 7 9-4 9 4v10l-9 4-9-4V7Z" />
      <path d="m3 7 9 4 9-4m-9 4v10m-5-16 10 5" />
    </svg>
  )
}

export function ReliefPage() {
  const { t, i18n } = useTranslation()
  const { session } = useAuth()
  const { hash } = useLocation()
  const [query] = useSearchParams()
  const isAdmin = session?.role === 'ADMIN'
  const canWrite = isAdmin || session?.role === 'COORDINATOR'
  const [board, setBoard] = useState<Board>(emptyBoard)
  const [failed, setFailed] = useState<Section[]>([])
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ message: string; error?: boolean } | null>(null)
  const [supplyId, setSupplyId] = useState('')
  const locale = i18n.language === 'ur' ? 'ur-PK' : 'en-PK'
  const formatDate = new Intl.DateTimeFormat(locale, { timeZone: 'Asia/Karachi', dateStyle: 'medium', timeStyle: 'short' })
  const number = new Intl.NumberFormat(locale)
  const locked = busy || loading
  const supplies = board.supplies.filter((item) => item.available > 0)
  const selectedSupply = supplies.find((item) => item.id === supplyId)
  const assigned = board.incidents.filter((item) => item.status === 'ASSIGNED')
  const incidentId = query.get('incident')
  const incidentScope = board.incidents.find((item) => item.id === incidentId)
  const reservationIncidents = incidentScope ? assigned.filter((item) => item.id === incidentScope.id) : assigned
  const displayedAllocations = incidentId ? board.allocations.filter((item) => item.incidentId === incidentId) : board.allocations
  const teamId = query.get('team')
  const teamScope = board.teams.find((team) => team.id === teamId)
  const displayedVolunteers = teamId ? board.volunteers.filter((person) => person.teamId === teamId) : board.volunteers
  const initialLoad = loading && attempt === 0

  useLayoutEffect(() => {
    if (initialLoad || !fields.slice(0, 3).some((section) => hash === '#relief-' + section)) return
    // Rows added by the first data load can move the linked section below the viewport.
    document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash, initialLoad])

  useEffect(() => {
    let current = true
    void Promise.allSettled([api.supplies(), api.allocations(), api.volunteers(), api.incidents(), api.teams()] as const)
      .then(([supplies, allocations, volunteers, incidents, teams]) => {
        if (!current) return
        const results = [supplies, allocations, volunteers, incidents, teams]
        setFailed(fields.filter((_, index) => results[index].status === 'rejected'))
        setBoard((old) => ({
          supplies: supplies.status === 'fulfilled' ? supplies.value : old.supplies,
          allocations: allocations.status === 'fulfilled' ? allocations.value : old.allocations,
          volunteers: volunteers.status === 'fulfilled' ? volunteers.value : old.volunteers,
          incidents: incidents.status === 'fulfilled' ? incidents.value : old.incidents,
          teams: teams.status === 'fulfilled' ? teams.value : old.teams,
        }))
        setLoading(false)
      })
    return () => { current = false }
  }, [attempt])

  function refresh() {
    setLoading(true)
    setAttempt((value) => value + 1)
  }

  async function run(work: () => Promise<unknown>, success: string, done?: () => void) {
    if (locked || !canWrite) return
    setNotice(null)
    setBusy(true)
    try {
      await work()
      done?.()
      setNotice({ message: t('relief.' + success) })
      refresh()
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0
      const isBusinessError = status === 400 || status === 409 || status === 422
      setNotice({ message: isBusinessError && error instanceof ApiError && i18n.language !== 'ur' ? error.message : t(status === 409 ? 'relief.conflict' : isBusinessError ? 'relief.checkValues' : 'relief.writeFailed'), error: true })
      if (status === 409 || status === 404 || status === 422) refresh()
    } finally {
      setBusy(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>, work: (data: FormData) => Promise<unknown>, success: string, reset = true) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    void run(() => work(data), success, reset ? () => {
      form.reset()
      if (form.id === 'relief-reserve') setSupplyId('')
    } : undefined)
  }

  function state(section: Section, count: number) {
    if (failed.includes(section)) return <Banner tone="error">{t('relief.sectionFailed')}</Banner>
    if (loading && !count) return <p role="status" className="atlas-incident-note">{t('common.loading')}</p>
    if (!count) return <p className="atlas-incident-note">{t('relief.empty.' + section)}</p>
    return null
  }

  return (
    <div className="atlas-relief">
      <section className="fw-dash-hero fw-relief-hero" aria-labelledby="relief-title">
        {!slowNetwork() && (
          <img
            src="/images/shelter-hero.jpg"
            srcSet="/images/shelter-hero-720.jpg 720w, /images/shelter-hero.jpg 1376w"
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
            <span className="fw-hero-risk-pill" data-level="LOW">
              <ReliefIcon />
              <span>{t('nav.relief')}</span>
            </span>
            <h1 id="relief-title" className="fw-dash-hero-title">{t('nav.relief')}</h1>
            <p className="fw-dash-hero-location fw-page-hero-sub">{t('relief.intro')}</p>
          </div>
          <button className="fw-hero-action-btn" type="button" disabled={locked} onClick={refresh}>
            <span>{t('relief.refresh')}</span>
            <AtlasArrow />
          </button>
        </div>
      </section>
      <nav className="atlas-incident-toolbar atlas-relief-nav" aria-label={t('nav.relief')}>
        {(['supplies', 'volunteers', 'allocations'] as const).map((section) => (
          <a key={section} href={'#relief-' + section}>{t('relief.' + section)}</a>
        ))}
      </nav>
      {notice && <Banner tone={notice.error ? 'error' : 'info'}>{notice.message}</Banner>}
      {busy && <p role="status" className="atlas-note">{t('relief.saving')}</p>}
      <div className="fw-relief-top-grid">
      <section className="atlas-relief-section" id="relief-supplies" aria-labelledby="relief-supplies-title">
        <h2 id="relief-supplies-title">{t('relief.supplies')}</h2>
        <p>{t('relief.stockHelp')}</p>
        {canWrite && !failed.includes('supplies') && (
          <details className="atlas-relief-tool">
            <summary>{t('relief.addSupply')}</summary>
            <form onSubmit={(event) => submit(event, (data) => api.addSupply({
              item: fieldText(data, 'item'), unit: fieldText(data, 'unit'), available: Number(data.get('available')),
            }), 'supplyAdded')}>
              <fieldset disabled={locked}>
                <label>{t('relief.item')}<input name="item" maxLength={80} required /></label>
                <label>{t('relief.unit')}<input name="unit" maxLength={20} required /></label>
                <label>{t('relief.available')}<input name="available" type="number" min={0} max={maximum} step={1} required /></label>
                <Action>{t('relief.addSupply')}</Action>
              </fieldset>
            </form>
          </details>
        )}
        {state('supplies', board.supplies.length)}
        {!!board.supplies.length && <ul className="atlas-relief-list">
          {board.supplies.map((item) => (
            <li key={item.id}>
              <div className="atlas-relief-row">
                <h3 dir="auto">{item.item}</h3>
                <dl>
                  <div><dt>{t('relief.available')}</dt><dd><bdi>{number.format(item.available)} {item.unit}</bdi></dd></div>
                  <div><dt>{t('relief.reserved')}</dt><dd><bdi>{number.format(item.allocated)} {item.unit}</bdi></dd></div>
                </dl>
              </div>
              {canWrite && !failed.includes('supplies') && (
                <details className="atlas-relief-tool atlas-relief-tool-inline">
                  <summary>{t('relief.manageStock')}</summary>
                  <form key={item.version} onSubmit={(event) => submit(event, (data) => api.updateStock(item, Number(data.get('available'))), 'stockUpdated', false)}>
                    <fieldset disabled={locked}>
                      <label>{t('relief.available')}<input name="available" type="number" min={0} max={maximum} step={1} defaultValue={item.available} required /></label>
                      <Action>{t('relief.saveStock')}</Action>
                    </fieldset>
                  </form>
                  {isAdmin && (item.allocated > 0 ? <p>{t('relief.cannotDelete')}</p> : (
                    <details className="atlas-relief-tool-inline"><summary>{t('relief.deleteSupply')}</summary>
                      <p>{t('relief.deleteConfirm')}</p>
                      <button type="button" className="atlas-incident-secondary" disabled={locked} onClick={() => void run(() => api.deleteSupply(item.id), 'supplyDeleted')}>{t('relief.confirmDelete')}</button>
                    </details>
                  ))}
                </details>
              )}
            </li>
          ))}
        </ul>}
      </section>

      <section className="atlas-relief-section" id="relief-volunteers" aria-labelledby="relief-volunteers-title">
        <h2 id="relief-volunteers-title">{t('relief.volunteers')}</h2>
        {teamId && <p>{t('relief.team')}: <bdi>{teamScope?.name ?? teamId}</bdi> · <Link className="atlas-auth-text-link" to="/relief#relief-volunteers">{t('relief.allVolunteers')}</Link></p>}
        {canWrite && !failed.includes('volunteers') && (
          <details className="atlas-relief-tool">
            <summary>{t('relief.addVolunteer')}</summary>
            <form onSubmit={(event) => submit(event, (data) => api.addVolunteer({
              name: fieldText(data, 'name'), phone: fieldText(data, 'phone'),
              skills: fieldText(data, 'skills').split(/[,،]/).map((skill) => skill.trim()).filter(Boolean),
              teamId: fieldText(data, 'team') || null, available: data.has('available'),
            }), 'volunteerAdded')}>
              <fieldset disabled={locked}>
                <label>{t('relief.name')}<input name="name" maxLength={80} required /></label>
                <label>{t('relief.phone')}<input name="phone" type="tel" maxLength={20} dir="ltr" required /></label>
                <label>{t('relief.skills')}<input name="skills" /></label>
                <SelectField key={teamScope?.id} label={t('relief.team')} name="team" initial={teamScope?.id}>
                  <option value="">{t('incidents.unassigned')}</option>
                  {board.teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
                </SelectField>
                <label className="atlas-relief-check"><input name="available" type="checkbox" defaultChecked />{t('relief.volunteerAvailable')}</label>
                <Action>{t('relief.addVolunteer')}</Action>
              </fieldset>
            </form>
          </details>
        )}
        {state('volunteers', displayedVolunteers.length)}
        {!!displayedVolunteers.length && <ul className="atlas-relief-list">
          {displayedVolunteers.map((person) => (
            <li key={person.id}>
              <div className="atlas-relief-row">
                <h3 dir="auto">{person.name}</h3>
                <span className="atlas-incident-status" data-status={person.available ? 'ASSIGNED' : 'RESOLVED'}>{t(person.available ? 'relief.volunteerAvailable' : 'relief.volunteerUnavailable')}</span>
              </div>
              {person.teamId && <p dir="auto">{board.teams.find((team) => team.id === person.teamId)?.name ?? person.teamId}</p>}
              {!!person.skills.length && <p dir="auto">{person.skills.join(i18n.language === 'ur' ? '، ' : ', ')}</p>}
              {canWrite && person.phone && <p>{t('relief.phone')}: <bdi>{person.phone}</bdi></p>}
            </li>
          ))}
        </ul>}
      </section>
      </div>

      <section className="atlas-relief-section" id="relief-allocations" aria-labelledby="relief-allocations-title">
        <h2 id="relief-allocations-title">{t('relief.allocations')}</h2>
        <p>{t('relief.allocationHelp')}</p>
        {incidentId && <p>{t('relief.filteredIncident')}: <bdi>{incidentScope?.title ?? incidentId}</bdi> · <Link className="atlas-auth-text-link" to="/relief#relief-allocations">{t('relief.allAllocations')}</Link></p>}
        {canWrite && !loading && (failed.includes('supplies') || failed.includes('incidents')) && <p>{t('relief.reserveUnavailable')}</p>}
        {canWrite && !loading && !failed.includes('supplies') && !failed.includes('incidents') && (
          supplies.length && reservationIncidents.length && (!incidentId || incidentScope) ? (
            <details className="atlas-relief-tool" key={incidentId ?? 'all'} open={incidentScope ? true : undefined}>
              <summary>{t('relief.reserveSupply')}</summary>
              <form id="relief-reserve" onSubmit={(event) => submit(event, (data) => api.reserveSupply({
                supplyId: fieldText(data, 'supply'), incidentId: fieldText(data, 'incident'), quantity: Number(data.get('quantity')),
              }), 'supplyReserved')}>
                <fieldset disabled={locked}>
                  <SelectField label={t('relief.item')} name="supply" required value={selectedSupply?.id ?? ''} onChange={setSupplyId}>
                    <option value="">{t('relief.chooseSupply')}</option>
                    {supplies.map((item) => <option key={item.id} value={item.id}>{item.item} · {number.format(item.available)} {item.unit}</option>)}
                  </SelectField>
                  <SelectField label={t('relief.incident')} name="incident" initial={incidentScope?.id} required>
                    <option value="">{t('relief.chooseIncident')}</option>
                    {reservationIncidents.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
                  </SelectField>
                  <label>{t('relief.quantity')}<input name="quantity" type="number" min={1} max={selectedSupply?.available ?? maximum} step={1} required /></label>
                  <Action>{t('relief.reserveSupply')}</Action>
                </fieldset>
              </form>
            </details>
          ) : <p className="atlas-incident-note">{t(supplies.length ? 'relief.noAssignedIncidents' : 'relief.noAvailableSupplies')}</p>
        )}
        {state('allocations', displayedAllocations.length)}
        {!!displayedAllocations.length && <ul className="atlas-relief-list">
          {displayedAllocations.map((item) => {
            const supply = board.supplies.find((entry) => entry.id === item.supplyId)
            const incident = board.incidents.find((entry) => entry.id === item.incidentId)
            return (
              <li key={item.id}>
                <div className="atlas-relief-row">
                  <div><h3 dir="auto">{supply?.item ?? t('relief.unknownSupply')}</h3><p dir="auto">{incident?.title ?? item.incidentId}</p></div>
                  <div><bdi>{number.format(item.quantity)} {supply?.unit}</bdi> · {t('relief.allocationStatus.' + item.status)}</div>
                </div>
                <p className="atlas-note"><time dateTime={item.closedAt ?? item.allocatedAt}>{formatDate.format(new Date(item.closedAt ?? item.allocatedAt))} · <bdi>PKT</bdi></time></p>
                {canWrite && item.status === 'RESERVED' && !failed.includes('allocations') && (
                  <details className="atlas-relief-tool-inline"><summary>{t('relief.markDelivered')}</summary>
                    <p>{t('relief.deliveryConfirm')}</p>
                    <button type="button" className="atlas-incident-secondary" disabled={locked} onClick={() => void run(() => api.deliverAllocation(item.id), 'delivered')}>{t('relief.confirmDelivery')}</button>
                  </details>
                )}
              </li>
            )
          })}
        </ul>}
      </section>
    </div>
  )
}
