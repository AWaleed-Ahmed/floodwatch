import { useEffect, useLayoutEffect, useState, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useSearchParams } from 'react-router'
import { ApiError, api } from '../api/client'
import { useAuth } from '../api/session'
import type { Allocation, Incident, ResponseTeam, Supply, Volunteer } from '../api/types'
import { AtlasArrow } from '../components/AtlasUtility'
import { Banner } from '../components/Banner'
import { SelectDropdown, type SelectOption } from '../components/SelectDropdown'
import { slowNetwork } from '../lib/network'
import { displayPhone } from '../lib/phone'
import { isMeaningfulText } from '../lib/textCheck'

const maximum = 1_000_000
const fields = ['supplies', 'allocations', 'volunteers', 'incidents', 'teams'] as const
type Section = typeof fields[number]
type Board = { supplies: Supply[]; allocations: Allocation[]; volunteers: Volunteer[]; incidents: Incident[]; teams: ResponseTeam[] }
const emptyBoard: Board = { supplies: [], allocations: [], volunteers: [], incidents: [], teams: [] }
const fieldText = (data: FormData, name: string) => String(data.get(name) ?? '').trim()

function SelectField({ label, name, options, required = false, value, initial, placeholder, searchable = false, disabled = false, onChange }: {
  label: string; name: string; options: SelectOption[]; required?: boolean; value?: string; initial?: string; placeholder?: string; searchable?: boolean; disabled?: boolean; onChange?: (value: string) => void
}) {
  return (
    <SelectDropdown
      label={label}
      name={name}
      options={options}
      required={required}
      value={value}
      defaultValue={initial}
      placeholder={placeholder}
      searchable={searchable}
      disabled={disabled}
      onChange={onChange}
    />
  )
}

function Action({ children }: { children: ReactNode }) {
  return <button type="submit" className="atlas-primary"><span>{children}</span><span className="atlas-primary-icon"><AtlasArrow /></span></button>
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M10 4v12M4 10h12" />
    </svg>
  )
}

function ReliefModal({ title, busy, onClose, children }: {
  title: string; busy: boolean; onClose: () => void; children: ReactNode
}) {
  const { t } = useTranslation()
  return createPortal(
    <div className="fw-auth-backdrop fw-admin-backdrop" onClick={() => { if (!busy) onClose() }}>
      <div
        className="fw-auth-dialog fw-admin-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fw-relief-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="fw-auth-dialog-head">
          <div className="fw-admin-dialog-head">
            <h2 id="fw-relief-dialog-title">{title}</h2>
          </div>
          <button
            type="button"
            className="fw-auth-close"
            onClick={onClose}
            disabled={busy}
            aria-label={t('menu.close')}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="fw-admin-modal-body">
          {children}
        </div>
      </div>
    </div>,
    document.body,
  )
}

function ReliefIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m3 7 9-4 9 4v10l-9 4-9-4V7Z" />
      <path d="m3 7 9 4 9-4m-9 4v10m-5-16 10 5" />
    </svg>
  )
}

type ReliefModalState =
  | { type: 'addSupply' }
  | { type: 'manageStock'; supply: Supply }
  | { type: 'addVolunteer' }
  | { type: 'addTeam' }
  | { type: 'deleteTeam'; team: ResponseTeam }
  | { type: 'reserveSupply' }
  | { type: 'deliverAllocation'; allocation: Allocation }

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
  const [modal, setModal] = useState<ReliefModalState | null>(null)
  const [notice, setNotice] = useState<{ message: string; error?: boolean } | null>(null)
  const [supplyId, setSupplyId] = useState('')
  const incidentId = query.get('incident')
  const [tab, setTab] = useState<'resources' | 'operations'>(
    hash === '#relief-allocations' || hash === '#relief-teams' || incidentId ? 'operations' : 'resources',
  )
  const locale = i18n.language === 'ur' ? 'ur-PK' : 'en-PK'
  const formatDate = new Intl.DateTimeFormat(locale, { timeZone: 'Asia/Karachi', dateStyle: 'medium', timeStyle: 'short' })
  const number = new Intl.NumberFormat(locale)
  const locked = busy || loading
  const supplies = board.supplies.filter((item) => item.available > 0)
  const selectedSupply = supplies.find((item) => item.id === supplyId)
  const assigned = board.incidents.filter((item) => item.status === 'ASSIGNED')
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

  useEffect(() => {
    if (!modal) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented) return
      if (event.key === 'Escape' && !busy) setModal(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [modal, busy])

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

  function submit(event: FormEvent<HTMLFormElement>, work: (data: FormData) => Promise<unknown>, success: string, reset = true, close = false) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    void run(() => work(data), success, () => {
      if (reset) {
        form.reset()
        if (form.id === 'relief-reserve') setSupplyId('')
      }
      if (close) setModal(null)
    })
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
      <div className="atlas-incident-toolbar atlas-admin-tabs">
        <div className="atlas-incident-filters" role="group" aria-label={t('nav.relief')}>
          <button
            type="button"
            aria-pressed={tab === 'resources'}
            disabled={busy}
            onClick={() => {
              setNotice(null)
              setModal(null)
              setTab('resources')
            }}
          >
            {t('relief.suppliesAndVolunteers')}
          </button>
          <button
            type="button"
            aria-pressed={tab === 'operations'}
            disabled={busy}
            onClick={() => {
              setNotice(null)
              setModal(null)
              setTab('operations')
            }}
          >
            {t('relief.teamsAndAllocations')}
          </button>
        </div>
      </div>
      {!modal && notice && <Banner tone={notice.error ? 'error' : 'info'}>{notice.message}</Banner>}
      {busy && <p role="status" className="atlas-note">{t('relief.saving')}</p>}
      {tab === 'resources' && (
      <div className="fw-relief-top-grid">
      <section className="atlas-relief-section" id="relief-supplies" aria-labelledby="relief-supplies-title">
        <div className="fw-admin-panel-head">
          <div className="fw-admin-panel-title">
            <h2 id="relief-supplies-title">{t('relief.supplies')}</h2>
            <span className="fw-admin-count">{board.supplies.length}</span>
          </div>
          {canWrite && !failed.includes('supplies') && (
            <button
              type="button"
              className="fw-admin-open-btn"
              disabled={locked}
              onClick={() => {
                setNotice(null)
                setModal({ type: 'addSupply' })
              }}
            >
              <PlusIcon />
              <span>{t('relief.addSupply')}</span>
            </button>
          )}
        </div>
        <p>{t('relief.stockHelp')}</p>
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
                <div className="fw-admin-row-actions">
                  <button
                    type="button"
                    className="atlas-incident-secondary fw-admin-edit-btn"
                    disabled={locked}
                    onClick={() => {
                      setNotice(null)
                      setModal({ type: 'manageStock', supply: item })
                    }}
                  >
                    {t('relief.manageStock')}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>}
      </section>

      <section className="atlas-relief-section" id="relief-volunteers" aria-labelledby="relief-volunteers-title">
        <div className="fw-admin-panel-head">
          <div className="fw-admin-panel-title">
            <h2 id="relief-volunteers-title">{t('relief.volunteers')}</h2>
            <span className="fw-admin-count">{displayedVolunteers.length}</span>
          </div>
          {canWrite && !failed.includes('volunteers') && (
            <button
              type="button"
              className="fw-admin-open-btn"
              disabled={locked}
              onClick={() => {
                setNotice(null)
                setModal({ type: 'addVolunteer' })
              }}
            >
              <PlusIcon />
              <span>{t('relief.addVolunteer')}</span>
            </button>
          )}
        </div>
        {teamId && <p>{t('relief.team')}: <bdi>{teamScope?.name ?? teamId}</bdi> · <Link className="atlas-auth-text-link" to="/relief#relief-volunteers">{t('relief.allVolunteers')}</Link></p>}
        {state('volunteers', displayedVolunteers.length)}
        {!!displayedVolunteers.length && <ul className="atlas-relief-list">
          {displayedVolunteers.map((person) => {
            const volunteerPhone = displayPhone(person.phone)
            return (
              <li key={person.id}>
                <div className="atlas-relief-row">
                  <h3 dir="auto">{person.name}</h3>
                  <span className="atlas-incident-status" data-status={person.available ? 'ASSIGNED' : 'RESOLVED'}>{t(person.available ? 'relief.volunteerAvailable' : 'relief.volunteerUnavailable')}</span>
                </div>
                {person.teamId && <p dir="auto">{board.teams.find((team) => team.id === person.teamId)?.name ?? person.teamId}</p>}
                {!!person.skills.length && <p dir="auto">{person.skills.join(i18n.language === 'ur' ? '، ' : ', ')}</p>}
                {canWrite && volunteerPhone && <p>{t('relief.phone')}: <bdi>{volunteerPhone}</bdi></p>}
              </li>
            )
          })}
        </ul>}
      </section>
      </div>
      )}

      {tab === 'operations' && (
      <div className="fw-relief-top-grid">
      <section className="atlas-relief-section" id="relief-teams" aria-labelledby="relief-teams-title">
        <div className="fw-admin-panel-head">
          <div className="fw-admin-panel-title">
            <h2 id="relief-teams-title">{t('relief.teams')}</h2>
            <span className="fw-admin-count">{board.teams.length}</span>
          </div>
          {canWrite && !failed.includes('teams') && (
            <button
              type="button"
              className="fw-admin-open-btn"
              disabled={locked}
              onClick={() => {
                setNotice(null)
                setModal({ type: 'addTeam' })
              }}
            >
              <PlusIcon />
              <span>{t('relief.addTeam')}</span>
            </button>
          )}
        </div>
        {state('teams', board.teams.length)}
        {!!board.teams.length && (
          <ul className="atlas-relief-list">
            {board.teams.map((team) => {
              const members = board.volunteers.filter((person) => person.teamId === team.id)
              return (
                <li key={team.id}>
                  <div className="atlas-relief-row">
                    <h3 dir="auto">{team.name}</h3>
                    <p>{t('relief.teamMembers')}: <bdi>{number.format(team.memberCount)}</bdi></p>
                  </div>
                  {members.length ? (
                    <ul className="atlas-incident-supply-list">
                      {members.map((person) => {
                        const memberPhone = displayPhone(person.phone)
                        return (
                          <li key={person.id}>
                            <div>
                              <strong dir="auto">{person.name}</strong>
                              {!!person.skills.length && <> · <bdi>{person.skills.join(i18n.language === 'ur' ? '، ' : ', ')}</bdi></>}
                              {canWrite && memberPhone && <> · <bdi>{memberPhone}</bdi></>}
                            </div>
                            <span>{t(person.available ? 'relief.volunteerAvailable' : 'relief.volunteerUnavailable')}</span>
                          </li>
                        )
                      })}
                    </ul>
                  ) : (
                    <p className="atlas-note">{t('relief.noTeamMembers')}</p>
                  )}
                  {canWrite && !failed.includes('teams') && (
                    <div className="fw-admin-row-actions">
                      <button
                        type="button"
                        className="atlas-incident-secondary fw-admin-edit-btn"
                        disabled={locked}
                        onClick={() => {
                          setNotice(null)
                          setModal({ type: 'deleteTeam', team })
                        }}
                      >
                        {t('relief.deleteTeam')}
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="atlas-relief-section" id="relief-allocations" aria-labelledby="relief-allocations-title">
        <div className="fw-admin-panel-head">
          <div className="fw-admin-panel-title">
            <h2 id="relief-allocations-title">{t('relief.allocations')}</h2>
            <span className="fw-admin-count">{displayedAllocations.length}</span>
          </div>
          {canWrite && !loading && !failed.includes('supplies') && !failed.includes('incidents') && supplies.length > 0 && reservationIncidents.length > 0 && (!incidentId || incidentScope) && (
            <button
              type="button"
              className="fw-admin-open-btn"
              disabled={locked}
              onClick={() => {
                setNotice(null)
                setModal({ type: 'reserveSupply' })
              }}
            >
              <PlusIcon />
              <span>{t('relief.reserveSupply')}</span>
            </button>
          )}
        </div>
        <p>{t('relief.allocationHelp')}</p>
        {incidentId && <p>{t('relief.filteredIncident')}: <bdi>{incidentScope?.title ?? incidentId}</bdi> · <Link className="atlas-auth-text-link" to="/relief#relief-allocations">{t('relief.allAllocations')}</Link></p>}
        {canWrite && !loading && (failed.includes('supplies') || failed.includes('incidents')) && <p>{t('relief.reserveUnavailable')}</p>}
        {canWrite && !loading && !failed.includes('supplies') && !failed.includes('incidents') && !(supplies.length && reservationIncidents.length && (!incidentId || incidentScope)) && (
          <p className="atlas-incident-note">{t(supplies.length ? 'relief.noAssignedIncidents' : 'relief.noAvailableSupplies')}</p>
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
                  <div className="fw-admin-row-actions">
                    <button
                      type="button"
                      className="atlas-incident-secondary fw-admin-edit-btn"
                      disabled={locked}
                      onClick={() => {
                        setNotice(null)
                        setModal({ type: 'deliverAllocation', allocation: item })
                      }}
                    >
                      {t('relief.markDelivered')}
                    </button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>}
      </section>
      </div>
      )}

      {modal?.type === 'addSupply' && (
        <ReliefModal title={t('relief.addSupply')} busy={busy} onClose={() => { if (!busy) setModal(null) }}>
          {notice?.error && <Banner tone="error">{notice.message}</Banner>}
          <form className="atlas-relief-tool" onSubmit={(event) => {
            const data = new FormData(event.currentTarget)
            if (!isMeaningfulText(fieldText(data, 'item')) || !isMeaningfulText(fieldText(data, 'unit'))) {
              event.preventDefault()
              setNotice({ message: t('common.invalidText'), error: true })
              return
            }
            submit(event, (form) => api.addSupply({
              item: fieldText(form, 'item'), unit: fieldText(form, 'unit'), available: Number(form.get('available')),
            }), 'supplyAdded', true, true)
          }}>
            <fieldset disabled={locked}>
              <label>{t('relief.item')}<input name="item" maxLength={80} required /></label>
              <label>{t('relief.unit')}<input name="unit" maxLength={20} required /></label>
              <label>{t('relief.available')}<input name="available" type="number" min={0} max={maximum} step={1} required /></label>
              <Action>{t('relief.addSupply')}</Action>
            </fieldset>
          </form>
        </ReliefModal>
      )}

      {modal?.type === 'addVolunteer' && (
        <ReliefModal title={t('relief.addVolunteer')} busy={busy} onClose={() => { if (!busy) setModal(null) }}>
          {notice?.error && <Banner tone="error">{notice.message}</Banner>}
          <form className="atlas-relief-tool" onSubmit={(event) => {
            const data = new FormData(event.currentTarget)
            const skills = fieldText(data, 'skills').split(/[,،]/).map((skill) => skill.trim()).filter(Boolean)
            if (!isMeaningfulText(fieldText(data, 'name')) || skills.some((skill) => !isMeaningfulText(skill))) {
              event.preventDefault()
              setNotice({ message: t('common.invalidText'), error: true })
              return
            }
            submit(event, (form) => api.addVolunteer({
              name: fieldText(form, 'name'), phone: fieldText(form, 'phone'),
              skills,
              teamId: fieldText(form, 'team') || null, available: form.has('available'),
            }), 'volunteerAdded', true, true)
          }}>
            <fieldset disabled={locked}>
              <label>{t('relief.name')}<input name="name" maxLength={80} required /></label>
              <label>{t('relief.phone')}<input name="phone" type="tel" maxLength={20} dir="ltr" required /></label>
              <label>{t('relief.skills')}<input name="skills" /></label>
              <SelectField
                key={teamScope?.id}
                label={t('relief.team')}
                name="team"
                initial={teamScope?.id ?? ''}
                options={[
                  { value: '', label: t('incidents.unassigned') },
                  ...board.teams.map((team) => ({ value: team.id, label: team.name })),
                ]}
              />
              <label className="atlas-relief-check"><input name="available" type="checkbox" defaultChecked />{t('relief.volunteerAvailable')}</label>
              <Action>{t('relief.addVolunteer')}</Action>
            </fieldset>
          </form>
        </ReliefModal>
      )}

      {modal?.type === 'addTeam' && (
        <ReliefModal title={t('relief.addTeam')} busy={busy} onClose={() => { if (!busy) setModal(null) }}>
          {notice?.error && <Banner tone="error">{notice.message}</Banner>}
          <form className="atlas-relief-tool" onSubmit={(event) => {
            const data = new FormData(event.currentTarget)
            if (!isMeaningfulText(fieldText(data, 'name'))) {
              event.preventDefault()
              setNotice({ message: t('common.invalidText'), error: true })
              return
            }
            submit(event, (form) => api.addTeam({
              name: fieldText(form, 'name'),
              memberCount: Number(form.get('memberCount')),
            }), 'teamAdded', true, true)
          }}>
            <fieldset disabled={locked}>
              <label>{t('relief.teamName')}<input name="name" minLength={2} maxLength={100} required /></label>
              <label>{t('relief.teamMembers')}<input name="memberCount" type="number" min={1} max={500} step={1} defaultValue={8} required /></label>
              <Action>{t('relief.addTeam')}</Action>
            </fieldset>
          </form>
        </ReliefModal>
      )}

      {modal?.type === 'deleteTeam' && (
        <ReliefModal title={t('relief.deleteTeam')} busy={busy} onClose={() => { if (!busy) setModal(null) }}>
          {notice?.error && <Banner tone="error">{notice.message}</Banner>}
          <p>{t('relief.deleteTeamConfirm')}</p>
          <p><strong dir="auto">{modal.team.name}</strong></p>
          <button
            type="button"
            className="atlas-primary"
            disabled={locked}
            onClick={() => void run(() => api.deleteTeam(modal.team.id), 'teamDeleted', () => setModal(null))}
          >
            <span>{t('relief.confirmDelete')}</span>
            <span className="atlas-primary-icon"><AtlasArrow /></span>
          </button>
        </ReliefModal>
      )}

      {modal?.type === 'manageStock' && (
        <ReliefModal title={t('relief.manageStock')} busy={busy} onClose={() => { if (!busy) setModal(null) }}>
          {notice?.error && <Banner tone="error">{notice.message}</Banner>}
          <p><strong dir="auto">{modal.supply.item}</strong></p>
          <form className="atlas-relief-tool" key={modal.supply.id + '-' + modal.supply.version} onSubmit={(event) => submit(event, (data) => api.updateStock(modal.supply, Number(data.get('available'))), 'stockUpdated', false, true)}>
            <fieldset disabled={locked}>
              <label>{t('relief.available')}<input name="available" type="number" min={0} max={maximum} step={1} defaultValue={modal.supply.available} required /></label>
              <Action>{t('relief.saveStock')}</Action>
            </fieldset>
          </form>
          {isAdmin && (
            <div className="fw-admin-modal-danger">
              {modal.supply.allocated > 0 ? <p>{t('relief.cannotDelete')}</p> : (
                <details className="atlas-relief-tool-inline">
                  <summary>{t('relief.deleteSupply')}</summary>
                  <p>{t('relief.deleteConfirm')}</p>
                  <button type="button" className="atlas-incident-secondary" disabled={locked} onClick={() => void run(() => api.deleteSupply(modal.supply.id), 'supplyDeleted', () => setModal(null))}>{t('relief.confirmDelete')}</button>
                </details>
              )}
            </div>
          )}
        </ReliefModal>
      )}

      {modal?.type === 'reserveSupply' && (
        <ReliefModal title={t('relief.reserveSupply')} busy={busy} onClose={() => { if (!busy) setModal(null) }}>
          {notice?.error && <Banner tone="error">{notice.message}</Banner>}
          <form className="atlas-relief-tool" id="relief-reserve" onSubmit={(event) => submit(event, (data) => api.reserveSupply({
            supplyId: fieldText(data, 'supply'), incidentId: fieldText(data, 'incident'), quantity: Number(data.get('quantity')),
          }), 'supplyReserved', true, true)}>
            <fieldset disabled={locked}>
              <SelectField
                label={t('relief.item')}
                name="supply"
                required
                searchable
                placeholder={t('relief.chooseSupply')}
                value={selectedSupply?.id ?? ''}
                onChange={setSupplyId}
                options={supplies.map((item) => ({
                  value: item.id,
                  label: `${item.item} · ${number.format(item.available)} ${item.unit}`,
                }))}
              />
              <SelectField
                label={t('relief.incident')}
                name="incident"
                initial={incidentScope?.id ?? ''}
                required
                searchable
                placeholder={t('relief.chooseIncident')}
                options={reservationIncidents.map((item) => ({ value: item.id, label: item.title }))}
              />
              <label>{t('relief.quantity')}<input name="quantity" type="number" min={1} max={selectedSupply?.available ?? maximum} step={1} required /></label>
              <Action>{t('relief.reserveSupply')}</Action>
            </fieldset>
          </form>
        </ReliefModal>
      )}

      {modal?.type === 'deliverAllocation' && (
        <ReliefModal title={t('relief.markDelivered')} busy={busy} onClose={() => { if (!busy) setModal(null) }}>
          {notice?.error && <Banner tone="error">{notice.message}</Banner>}
          <p>{t('relief.deliveryConfirm')}</p>
          <button
            type="button"
            className="atlas-primary"
            disabled={locked}
            onClick={() => void run(() => api.deliverAllocation(modal.allocation.id), 'delivered', () => setModal(null))}
          >
            <span>{t('relief.confirmDelivery')}</span>
            <span className="atlas-primary-icon"><AtlasArrow /></span>
          </button>
        </ReliefModal>
      )}
    </div>
  )
}
