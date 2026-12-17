import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { areaLabel, groupAreas } from '../api/areaLabel'
import { ApiError, api } from '../api/client'
import { useAuth } from '../api/session'
import type { AlertRule, Area, ResponseTeam, RiskLevel, Shelter, ShelterFields, ShelterStatus, StaffAccount } from '../api/types'
import { AtlasArrow } from '../components/AtlasUtility'
import { Banner } from '../components/Banner'
import { SelectDropdown, type SelectOption } from '../components/SelectDropdown'
import { reloadAreas } from '../hooks/useSelectedArea'
import { slowNetwork } from '../lib/network'

const sections = ['areas', 'rules', 'users'] as const
type Section = typeof sections[number]
type DataSource = 'areas' | 'shelters' | 'rules' | 'users'
const riskLevels: RiskLevel[] = ['LOW', 'MEDIUM', 'HIGH']
const shelterStatuses: ShelterStatus[] = ['OPEN', 'FULL', 'CLOSED', 'UNCONFIRMED']
const text = (data: FormData, name: string) => String(data.get(name) ?? '').trim()

function Select({ label, name, initial = '', options, placeholder, searchable = false, required = true, onChange }: {
  label: string; name: string; initial?: string; options: SelectOption[]; placeholder?: string; searchable?: boolean; required?: boolean; onChange?: (value: string) => void
}) {
  return (
    <SelectDropdown
      onChange={onChange}
      label={label}
      name={name}
      defaultValue={initial}
      options={options}
      placeholder={placeholder}
      searchable={searchable}
      required={required}
    />
  )
}

function LocationFields({ item }: { item?: Pick<Area, 'name' | 'latitude' | 'longitude'> }) {
  const { t } = useTranslation()
  return (
    <>
      <label>{t('admin.name')}<input name="name" defaultValue={item?.name} minLength={3} maxLength={120} required /></label>
      <label>{t('incidents.latitude')}<input name="latitude" type="number" min={23.5} max={37.1} step="any" defaultValue={item?.latitude} required dir="ltr" /></label>
      <label>{t('incidents.longitude')}<input name="longitude" type="number" min={60.8} max={77.9} step="any" defaultValue={item?.longitude} required dir="ltr" /></label>
    </>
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

function AdminModal({ title, subtitle, busy, onClose, children }: {
  title: string; subtitle?: string; busy: boolean; onClose: () => void; children: ReactNode
}) {
  const { t } = useTranslation()
  return createPortal(
    <div className="fw-auth-backdrop fw-admin-backdrop" onClick={() => { if (!busy) onClose() }}>
      <div
        className="fw-auth-dialog fw-admin-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fw-admin-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="fw-auth-dialog-head">
          <div className="fw-admin-dialog-head">
            <h2 id="fw-admin-dialog-title">{title}</h2>
            {subtitle && <p className="fw-admin-dialog-sub" dir="auto">{subtitle}</p>}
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

function AdminIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v2m0 14v2M3 12h2m14 0h2m-15.4-6.4 1.4 1.4m10 10 1.4 1.4m0-12.8L17 7m-10 10-1.4 1.4" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  )
}

function DeleteControl({ locked, action }: { locked: boolean; action: () => void }) {
  const { t } = useTranslation()
  return (
    <details className="atlas-relief-tool-inline">
      <summary>{t('admin.delete')}</summary>
      <p>{t('admin.confirmHint')}</p>
      <button className="atlas-incident-secondary" type="button" disabled={locked} onClick={action}>{t('admin.confirmDelete')}</button>
    </details>
  )
}

function slugifyAreaId(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  return slug.length >= 2 ? slug : 'area-' + slug
}

function areaPayload(data: FormData): Omit<Area, 'id'> {
  return { name: text(data, 'name'), latitude: Number(data.get('latitude')), longitude: Number(data.get('longitude')), riverName: text(data, 'river') }
}

function shelterPayload(data: FormData): ShelterFields {
  return {
    areaId: text(data, 'area'), name: text(data, 'name'), latitude: Number(data.get('latitude')),
    longitude: Number(data.get('longitude')), capacity: Number(data.get('capacity')),
    status: text(data, 'status') as ShelterStatus, contact: text(data, 'contact'), sample: data.has('sample'),
  }
}

/** The editable fields of a saved shelter, so one field can change without retyping the rest. */
function shelterFieldsOf({ areaId, name, latitude, longitude, capacity, status, contact, sample }: Shelter): ShelterFields {
  return { areaId, name, latitude, longitude, capacity, status, contact, sample }
}

type AdminModalState =
  | { type: 'addArea' }
  | { type: 'editArea'; area: Area }
  | { type: 'addShelter' }
  | { type: 'editShelter'; shelter: Shelter }
  | { type: 'addStaff' }
  | { type: 'deleteStaff'; account: StaffAccount }

export function AdminPage() {
  const { t, i18n } = useTranslation()
  const { session } = useAuth()
  const [section, setSection] = useState<Section>('areas')
  const [modal, setModal] = useState<AdminModalState | null>(null)
  const [areas, setAreas] = useState<Area[] | null>(null)
  const [shelters, setShelters] = useState<Shelter[] | null>(null)
  const [rules, setRules] = useState<AlertRule[] | null>(null)
  const [teams, setTeams] = useState<ResponseTeam[]>([])
  const [newStaffRole, setNewStaffRole] = useState('RESPONDER')
  const [staffUsers, setStaffUsers] = useState<StaffAccount[] | null>(null)
  const [selectedCity, setSelectedCity] = useState<string | null>(null)
  const [selectedAreaId, setSelectedAreaId] = useState('')
  const [areaQuery, setAreaQuery] = useState('')
  const [shelterQuery, setShelterQuery] = useState('')
  const [failed, setFailed] = useState<DataSource[]>([])
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ message: string; error?: boolean } | null>(null)
  const [weekEmail, setWeekEmail] = useState<{ areaId: string; message?: string; error?: boolean } | null>(null)
  const locked = loading || busy
  const areaList = areas ?? []
  const areaName = (id: string) => {
    const found = areaList.find((area) => area.id === id)
    return found ? areaLabel(found, t) : id
  }

  const defaultCity = t('atlas.defaultCity')
  const cityGroups = groupAreas(areaList, defaultCity)
  const activeCity = selectedCity && cityGroups.some((group) => group.city === selectedCity)
    ? selectedCity
    : (cityGroups[0]?.city ?? '')
  const activeGroup = cityGroups.find((group) => group.city === activeCity)
  const cityAreas = activeGroup?.areas ?? []
  const activeAreaId = selectedAreaId && cityAreas.some((area) => area.id === selectedAreaId) ? selectedAreaId : ''
  const areaNeedle = areaQuery.trim().toLowerCase()
  const visibleAreas = (activeAreaId ? cityAreas.filter((area) => area.id === activeAreaId) : cityAreas).filter((area) => {
    if (!areaNeedle) return true
    return [areaLabel(area, t), area.name, area.id, area.riverName].some((field) => field.toLowerCase().includes(areaNeedle))
  })
  const cityAreaIds = new Set(cityAreas.map((area) => area.id))
  const shelterNeedle = shelterQuery.trim().toLowerCase()
  const visibleShelters = (shelters ?? []).filter((shelter) =>
    activeAreaId ? shelter.areaId === activeAreaId : cityAreaIds.has(shelter.areaId),
  ).filter((shelter) => {
    if (!shelterNeedle) return true
    return [shelter.name, areaName(shelter.areaId), t('shelterStatus.' + shelter.status)].some((field) =>
      field.toLowerCase().includes(shelterNeedle),
    )
  })
  const selectedRuleArea = cityAreas.find((area) => area.id === activeAreaId) ?? cityAreas[0] ?? null
  const ruleAreaId = selectedRuleArea?.id ?? ''

  useEffect(() => {
    let current = true
    void Promise.allSettled([api.areas(), api.shelters(), api.alertRules(), api.staffUsers()] as const).then(([areas, shelters, rules, users]) => {
      if (!current) return
      if (areas.status === 'fulfilled') setAreas(areas.value)
      if (shelters.status === 'fulfilled') setShelters(shelters.value)
      if (rules.status === 'fulfilled') setRules(rules.value)
      if (users.status === 'fulfilled') setStaffUsers(users.value)
      const results = [areas, shelters, rules, users]
      const sources: DataSource[] = ['areas', 'shelters', 'rules', 'users']
      setFailed(sources.filter((_, index) => results[index].status !== 'fulfilled'))
      setRevision((value) => value + 1)
      setLoading(false)
    })
    void api.teams().then((items) => { if (current) setTeams(items) }).catch(() => undefined)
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

  function openModal(next: AdminModalState) {
    setNotice(null)
    setModal(next)
  }

  function closeModal() {
    if (!busy) setModal(null)
  }

  function refresh() {
    void reloadAreas()
    setLoading(true)
    setAttempt((value) => value + 1)
  }

  async function run(work: () => Promise<unknown>, success: string, reload = true, done?: () => void) {
    if (locked) return
    setBusy(true)
    setNotice(null)
    try {
      await work()
      done?.()
      setNotice({ message: t('admin.' + success) })
      if (reload) refresh()
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0
      const details = error instanceof ApiError && [400, 404, 409, 422].includes(status) && i18n.language !== 'ur' ? error.message : null
      setNotice({ error: true, message: details ?? t('admin.' + (status === 429 ? 'demoLimit' : status === 409 ? 'conflict' : status === 400 ? 'invalid' : 'writeFailed')) })
      if ([404, 409].includes(status)) refresh()
    } finally {
      setBusy(false)
    }
  }

  async function sendWeekEmail(areaId: string) {
    if (locked) return
    setBusy(true)
    setNotice(null)
    setWeekEmail({ areaId })
    try {
      const plan = await api.previewDemoWeekEmail(areaId)
      if (!plan.recipients) {
        setWeekEmail({ areaId, error: true, message: t('admin.weekEmailNobody') })
        return
      }
      if (!window.confirm(t('admin.weekEmailConfirm', { total: plan.recipients, subject: plan.subject, interpolation: { escapeValue: false } }))) {
        setWeekEmail(null)
        return
      }
      const { sent, failed: notSent, skipped } = await api.sendDemoWeekEmail(areaId)
      setWeekEmail({ areaId, error: notSent > 0, message: t('admin.weekEmailSent', { sent, failed: notSent, skipped }) })
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0
      const details = error instanceof ApiError && i18n.language !== 'ur' ? error.message : null
      setWeekEmail({ areaId, error: true, message: details || t(status === 429 ? 'admin.weekEmailLimit' : 'admin.weekEmailFailed') })
    } finally {
      setBusy(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>, work: (data: FormData) => Promise<unknown>, success: string, { reset = false, reload = true, close = false } = {}) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    void run(() => work(data), success, reload, () => {
      if (reset) form.reset()
      if (close) setModal(null)
    })
  }

  function areaField(initial?: string) {
    return (
      <Select
        label={t('common.area')}
        name="area"
        initial={initial}
        searchable
        placeholder={t('admin.chooseArea')}
        options={cityGroups.flatMap((group) =>
          group.areas.map((area) => {
            const label = areaLabel(area, t)
            return {
              value: area.id,
              label,
              group: group.city,
              aliases: label === area.name ? undefined : [area.name],
            }
          }),
        )}
      />
    )
  }

  function riskField(label: string, initial: RiskLevel) {
    return (
      <Select
        label={label}
        name="level"
        initial={initial}
        options={riskLevels.map((level) => ({ value: level, label: t('risk.level.' + level) }))}
      />
    )
  }

  function shelterFields(shelter?: Shelter, defaultAreaId?: string) {
    return (
      <>
        {areaField(shelter?.areaId ?? defaultAreaId)}
        <LocationFields item={shelter} />
        <label>{t('admin.capacity')}<input name="capacity" type="number" min={0} max={100000} step={1} defaultValue={shelter?.capacity} required /></label>
        <Select
          label={t('admin.status')}
          name="status"
          initial={shelter?.status ?? 'UNCONFIRMED'}
          options={shelterStatuses.map((status) => ({ value: status, label: t('shelterStatus.' + status) }))}
        />
        <label>{t('admin.contact')}<input name="contact" maxLength={60} defaultValue={shelter?.contact} /></label>
        <label className="atlas-relief-check"><input type="checkbox" name="sample" defaultChecked={shelter?.sample ?? false} />{t('admin.sample')}</label>
      </>
    )
  }

  const areasFailed = failed.includes('areas')
  const sheltersFailed = failed.includes('areas') || failed.includes('shelters')
  const usersFailed = failed.includes('users')
  const staffList = staffUsers ?? []
  const adminCount = staffList.filter((account) => account.role === 'ADMIN').length
  const sectionFailed = section === 'users' ? usersFailed
    : section === 'areas' ? sheltersFailed
      : failed.includes('areas') || failed.includes('rules')

  return (
    <div className="atlas-admin atlas-relief">
      <section className="fw-dash-hero fw-admin-hero" aria-labelledby="admin-title">
        {!slowNetwork() && (
          <img
            src="/images/hero-banner.jpg"
            srcSet="/images/hero-banner-720.jpg 720w, /images/hero-banner.jpg 1376w"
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
              <AdminIcon />
              <span>{t('nav.admin')}</span>
            </span>
            <h1 id="admin-title" className="fw-dash-hero-title">{t('nav.admin')}</h1>
            <p className="fw-dash-hero-location fw-page-hero-sub">{t('admin.intro')}</p>
          </div>
          <button type="button" className="fw-hero-action-btn" disabled={locked} onClick={refresh}>
            <span>{t('admin.refresh')}</span>
            <AtlasArrow />
          </button>
        </div>
      </section>
      <div className="atlas-incident-toolbar atlas-admin-tabs">
        <div className="atlas-incident-filters" role="group" aria-label={t('admin.sections')}>
          {sections.map((item) => (
            <button
              type="button"
              key={item}
              aria-pressed={item === section}
              disabled={busy}
              onClick={() => {
                setNotice(null)
                setModal(null)
                setSection(item)
              }}
            >
              {t(item === 'areas' ? 'admin.areasAndShelters' : item === 'rules' ? 'admin.rulesAndDemo' : 'admin.users')}
            </button>
          ))}
        </div>
      </div>
      {!modal && notice && <Banner tone={notice.error ? 'error' : 'info'}>{notice.message}</Banner>}
      {loading && <p role="status" className="atlas-incident-note">{t('common.loading')}</p>}
      {sectionFailed && <Banner tone="error">{t('admin.loadFailed')}</Banner>}

      {(section === 'areas' || section === 'rules') && cityGroups.length > 0 && (
        <div className="fw-admin-filter-bar">
          <SelectDropdown
            label={t('common.city')}
            searchable
            searchPlaceholder={t('common.searchCity')}
            emptyLabel={t('common.noMatchingCities')}
            value={activeCity}
            options={cityGroups.map((group) => ({
              value: group.city,
              label: group.city,
              meta: String(group.areas.length),
            }))}
            onChange={(city) => {
              setSelectedCity(city)
              setSelectedAreaId('')
            }}
          />
          <SelectDropdown
            label={t('common.area')}
            searchable
            searchPlaceholder={t('common.searchArea')}
            emptyLabel={t('common.noMatchingAreas')}
            value={section === 'rules' ? ruleAreaId : activeAreaId}
            options={[
              ...(section === 'areas' ? [{ value: '', label: t('admin.allAreasInCity', { count: cityAreas.length }) }] : []),
              ...cityAreas.map((area) => {
                const label = areaLabel(area, t)
                return {
                  value: area.id,
                  label,
                  aliases: label === area.name ? undefined : [area.name],
                }
              }),
            ]}
            onChange={setSelectedAreaId}
          />
        </div>
      )}

      {section === 'areas' && (
        <div className="fw-admin-split">
            <section className="atlas-relief-section fw-admin-panel" aria-labelledby="admin-areas-title">
              <div className="fw-admin-panel-head">
                <div className="fw-admin-panel-title">
                  <h2 id="admin-areas-title">{t('admin.areas')}</h2>
                  <span className="fw-admin-count">{visibleAreas.length}</span>
                </div>
                <button
                  type="button"
                  className="fw-admin-open-btn"
                  disabled={locked || areasFailed}
                  onClick={() => openModal({ type: 'addArea' })}
                >
                  <PlusIcon />
                  <span>{t('admin.addArea')}</span>
                </button>
              </div>
              <input
                type="search"
                className="fw-admin-search"
                value={areaQuery}
                onChange={(event) => setAreaQuery(event.target.value)}
                placeholder={t('common.searchArea')}
                aria-label={t('common.searchArea')}
              />
              {areas && !visibleAreas.length && <p>{t('admin.noAreas')}</p>}
              {!!visibleAreas.length && (
                <ul className="atlas-relief-list">
                  {visibleAreas.map((area) => (
                    <li key={area.id}>
                      <div className="atlas-relief-row">
                        <h3 dir="auto">{areaLabel(area, t)}</h3>
                        <p><bdi>{area.id}</bdi> · <bdi>{area.riverName}</bdi></p>
                      </div>
                      <div className="fw-admin-row-actions">
                        <button
                          type="button"
                          className="atlas-incident-secondary fw-admin-edit-btn"
                          disabled={locked || areasFailed}
                          onClick={() => openModal({ type: 'editArea', area })}
                        >
                          {t('admin.edit')}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="atlas-relief-section fw-admin-panel" aria-labelledby="admin-shelters-title">
              <div className="fw-admin-panel-head">
                <div className="fw-admin-panel-title">
                  <h2 id="admin-shelters-title">{t('admin.shelters')}</h2>
                  <span className="fw-admin-count">{visibleShelters.length}</span>
                </div>
                <button
                  type="button"
                  className="fw-admin-open-btn"
                  disabled={locked || sheltersFailed || !areaList.length}
                  onClick={() => openModal({ type: 'addShelter' })}
                >
                  <PlusIcon />
                  <span>{t('admin.addShelter')}</span>
                </button>
              </div>
              <input
                type="search"
                className="fw-admin-search"
                value={shelterQuery}
                onChange={(event) => setShelterQuery(event.target.value)}
                placeholder={t('admin.searchShelters')}
                aria-label={t('admin.searchShelters')}
              />
              {!loading && !areasFailed && !areaList.length && <p>{t('admin.noAreas')}</p>}
              {shelters && !visibleShelters.length && (
                <p>{t(shelters.length ? 'admin.noSheltersInSelection' : 'admin.noShelters')}</p>
              )}
              {!!visibleShelters.length && (
                <ul className="atlas-relief-list">
                  {visibleShelters.map((shelter) => (
                    <li key={shelter.id}>
                      <div className="atlas-relief-row">
                        <h3 dir="auto">{shelter.name}</h3>
                        <p><bdi>{areaName(shelter.areaId)}</bdi> · {t('shelterStatus.' + shelter.status)}{shelter.sample && ' · ' + t('admin.sampleShort')}</p>
                      </div>
                      <form key={'status-' + revision} className="atlas-admin-quick-status" onSubmit={(event) => submit(event, (data) => api.updateShelter(shelter.id, { ...shelterFieldsOf(shelter), status: text(data, 'status') as ShelterStatus }), 'saved')}>
                        <fieldset disabled={locked || sheltersFailed}>
                          <Select
                            label={t('admin.quickStatus')}
                            name="status"
                            initial={shelter.status}
                            options={shelterStatuses.map((status) => ({ value: status, label: t('shelterStatus.' + status) }))}
                          />
                          <Action>{t('admin.setStatus')}</Action>
                        </fieldset>
                      </form>
                      <div className="fw-admin-row-actions">
                        <button
                          type="button"
                          className="atlas-incident-secondary fw-admin-edit-btn"
                          disabled={locked || sheltersFailed || !areaList.length}
                          onClick={() => openModal({ type: 'editShelter', shelter })}
                        >
                          {t('admin.edit')}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
      )}

      {section === 'rules' && (
        <div className="fw-admin-split fw-admin-split-equal">
          <section className="atlas-relief-section fw-admin-panel" aria-labelledby="admin-rules-title">
            <div className="fw-admin-panel-head">
              <h2 id="admin-rules-title">{t('admin.rules')}</h2>
            </div>
            <p>{t('admin.ruleHelp')}</p>
            {!loading && !sectionFailed && !areaList.length && <p>{t('admin.noAreas')}</p>}
            {!!rules && selectedRuleArea && (() => {
              const rule = rules.find((item) => item.areaId === selectedRuleArea.id)
              return (
                <ul className="atlas-relief-list">
                  <li key={selectedRuleArea.id}>
                    <div className="atlas-relief-row">
                      <h3 dir="auto">{areaLabel(selectedRuleArea, t)}</h3>
                      <p>{t(!rule ? 'admin.noRule' : rule.enabled ? 'admin.enabled' : 'admin.disabled')}{rule && ' · ' + t('risk.level.' + rule.minLevel)}</p>
                    </div>
                    <form
                      className="atlas-relief-tool"
                      key={selectedRuleArea.id + '-' + revision}
                      onSubmit={(event) => submit(event, (data) => api.saveAlertRule(selectedRuleArea.id, text(data, 'level') as RiskLevel, data.has('enabled')), 'saved')}
                    >
                      <fieldset disabled={locked || sectionFailed}>
                        {riskField(t('alerts.minimumLevel'), rule?.minLevel ?? 'MEDIUM')}
                        <label className="atlas-relief-check"><input type="checkbox" name="enabled" defaultChecked={rule?.enabled ?? false} />{t('admin.enableRule')}</label>
                        <Action>{t('admin.saveRule')}</Action>
                      </fieldset>
                    </form>
                  </li>
                </ul>
              )
            })()}
          </section>

          <section className="atlas-relief-section fw-admin-panel" aria-labelledby="admin-demo-title">
            <div className="fw-admin-panel-head">
              <h2 id="admin-demo-title">{t('admin.demo')}</h2>
            </div>
            <Banner tone="info">{t('admin.demoHelp')}</Banner>
            {!loading && !areasFailed && !areaList.length && <p>{t('admin.noAreas')}</p>}
            <form key={ruleAreaId || 'demo'} className="atlas-relief-tool" onSubmit={(event) => submit(event, (data) => api.sendDemoAlert(text(data, 'area'), text(data, 'level') as RiskLevel), 'demoSent', { reload: false })}>
              <fieldset disabled={locked || areasFailed || !areaList.length}>
                {areaField(ruleAreaId || undefined)}
                {riskField(t('admin.demoLevel'), 'HIGH')}
                <Action>{t('admin.sendDemo')}</Action>
              </fieldset>
            </form>
            <Link to="/alerts" className="atlas-auth-text-link">{t('alerts.inbox')} <AtlasArrow /></Link>
            {selectedRuleArea && (
              <form className="atlas-relief-tool" onSubmit={(event) => { event.preventDefault(); void sendWeekEmail(selectedRuleArea.id) }}>
                <h3 dir="auto">{t('admin.weekEmail', { area: areaLabel(selectedRuleArea, t) })}</h3>
                <p>{t('admin.weekEmailHelp')}</p>
                <fieldset disabled={locked || areasFailed}>
                  <Action>{t(busy && weekEmail && !weekEmail.message ? 'admin.weekEmailSending' : 'admin.sendWeekEmail')}</Action>
                </fieldset>
                {weekEmail?.message && weekEmail.areaId === selectedRuleArea.id && (
                  <Banner tone={weekEmail.error ? 'error' : 'info'}>{weekEmail.message}</Banner>
                )}
              </form>
            )}
          </section>
        </div>
      )}

      {section === 'users' && (
        <section className="atlas-relief-section" aria-label={t('admin.users')}>
          <div className="fw-admin-panel-head">
            <div className="fw-admin-panel-title">
              <h2>{t('admin.users')}</h2>
              <span className="fw-admin-count">{staffList.length}</span>
            </div>
            <button
              type="button"
              className="fw-admin-open-btn"
              disabled={busy}
              onClick={() => {
                setNewStaffRole('RESPONDER')
                openModal({ type: 'addStaff' })
              }}
            >
              <PlusIcon />
              <span>{t('admin.addStaff')}</span>
            </button>
          </div>
          <p>{t('admin.usersHelp')}</p>
          {staffUsers && !staffList.length && <p>{t('admin.noStaff')}</p>}
          {!!staffList.length && (
            <ul className="atlas-relief-list">
              {staffList.map((account) => {
                const isCurrentUser = Boolean(session?.username && account.username === session.username)
                return (
                  <li key={account.id}>
                    <div className="atlas-relief-row">
                      <h3 dir="auto">{account.displayName}</h3>
                      <p>
                        <bdi>{account.email || account.username}</bdi> · {t('auth.roles.' + account.role)}
                        {account.teamId && <> · <bdi>{teams.find((team) => team.id === account.teamId)?.name ?? account.teamId}</bdi></>}
                        {isCurrentUser && ' · ' + t('admin.currentAccount')}
                      </p>
                    </div>
                    <div className="fw-admin-row-actions">
                      <button
                        type="button"
                        className="atlas-incident-secondary fw-admin-edit-btn"
                        disabled={locked || usersFailed || isCurrentUser || (account.role === 'ADMIN' && adminCount <= 1)}
                        onClick={() => openModal({ type: 'deleteStaff', account })}
                      >
                        {t('admin.delete')}
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}

      {modal?.type === 'addArea' && (
        <AdminModal title={t('admin.addArea')} busy={busy} onClose={closeModal}>
          {notice?.error && <Banner tone="error">{notice.message}</Banner>}
          <form className="atlas-relief-tool" onSubmit={(event) => submit(event, (data) => {
            const name = text(data, 'name')
            const city = text(data, 'city') || activeCity || defaultCity
            const group = cityGroups.find((item) => item.city === city)
            const refAreas = group?.areas ?? []
            const latitude = refAreas.length
              ? Number((refAreas.reduce((sum, item) => sum + item.latitude, 0) / refAreas.length).toFixed(4))
              : 33.6844
            const longitude = refAreas.length
              ? Number((refAreas.reduce((sum, item) => sum + item.longitude, 0) / refAreas.length).toFixed(4))
              : 73.0479
            const riverName = refAreas[0]?.riverName ?? 'Nullah Lai'
            return api.createArea({
              id: slugifyAreaId(name),
              name,
              latitude,
              longitude,
              riverName,
              ...(city && city !== defaultCity ? { city } : {}),
            })
          }, 'saved', { reset: true, close: true })}>
            <fieldset disabled={locked || areasFailed}>
              <Select
                label={t('common.city')}
                name="city"
                searchable
                initial={activeCity || defaultCity}
                options={cityGroups.length
                  ? cityGroups.map((group) => ({ value: group.city, label: group.city, meta: String(group.areas.length) }))
                  : [{ value: defaultCity, label: defaultCity }]}
              />
              <label>{t('admin.name')}<input name="name" minLength={3} maxLength={120} required /></label>
              <Action>{t('admin.addArea')}</Action>
            </fieldset>
          </form>
        </AdminModal>
      )}

      {modal?.type === 'editArea' && (
        <AdminModal title={t('admin.editArea')} subtitle={areaLabel(modal.area, t)} busy={busy} onClose={closeModal}>
          {notice?.error && <Banner tone="error">{notice.message}</Banner>}
          <form className="atlas-relief-tool" key={modal.area.id + '-' + revision} onSubmit={(event) => submit(event, (data) => api.updateArea(modal.area.id, areaPayload(data)), 'saved', { close: true })}>
            <fieldset disabled={locked || areasFailed}>
              <LocationFields item={modal.area} />
              <label>{t('admin.river')}<input name="river" defaultValue={modal.area.riverName} minLength={2} maxLength={80} required /></label>
              <Action>{t('admin.save')}</Action>
            </fieldset>
          </form>
          <div className="fw-admin-modal-danger">
            <DeleteControl locked={locked || areasFailed} action={() => void run(() => api.deleteArea(modal.area.id), 'deleted', true, () => setModal(null))} />
          </div>
        </AdminModal>
      )}

      {modal?.type === 'addShelter' && (
        <AdminModal title={t('admin.addShelter')} busy={busy} onClose={closeModal}>
          {notice?.error && <Banner tone="error">{notice.message}</Banner>}
          <form className="atlas-relief-tool" key={activeAreaId || 'add-shelter'} onSubmit={(event) => submit(event, (data) => api.createShelter(shelterPayload(data)), 'saved', { reset: true, close: true })}>
            <fieldset disabled={locked || sheltersFailed || !areaList.length}>
              {shelterFields(undefined, activeAreaId || undefined)}
              <Action>{t('admin.addShelter')}</Action>
            </fieldset>
          </form>
        </AdminModal>
      )}

      {modal?.type === 'editShelter' && (
        <AdminModal title={t('admin.editShelter')} subtitle={modal.shelter.name} busy={busy} onClose={closeModal}>
          {notice?.error && <Banner tone="error">{notice.message}</Banner>}
          <form className="atlas-relief-tool" key={modal.shelter.id + '-' + revision} onSubmit={(event) => submit(event, (data) => api.updateShelter(modal.shelter.id, shelterPayload(data)), 'saved', { close: true })}>
            <fieldset disabled={locked || sheltersFailed || !areaList.length}>
              {shelterFields(modal.shelter)}
              <Action>{t('admin.save')}</Action>
            </fieldset>
          </form>
          <div className="fw-admin-modal-danger">
            <DeleteControl locked={locked || sheltersFailed} action={() => void run(() => api.deleteShelter(modal.shelter.id), 'deleted', true, () => setModal(null))} />
          </div>
        </AdminModal>
      )}

      {modal?.type === 'addStaff' && (
        <AdminModal title={t('admin.addStaff')} subtitle={t('admin.usersHelp')} busy={busy} onClose={closeModal}>
          {notice?.error && <Banner tone="error">{notice.message}</Banner>}
          <form className="atlas-relief-tool" onSubmit={(event) => submit(event, (data) => api.createStaff({
            email: text(data, 'email'),
            password: String(data.get('password') ?? ''),
            displayName: text(data, 'displayName'),
            role: text(data, 'role') as 'RESPONDER' | 'COORDINATOR',
            ...(text(data, 'teamId') && { teamId: text(data, 'teamId') }),
          }), 'staffCreated', { reset: true, reload: true, close: true })}>
            <fieldset disabled={busy}>
              <label>{t('auth.email')}<input name="email" type="email" dir="ltr" maxLength={254} required /></label>
              <label>{t('admin.name')}<input name="displayName" minLength={2} maxLength={100} required /></label>
              <Select
                label={t('admin.staffRole')}
                name="role"
                initial="RESPONDER"
                onChange={setNewStaffRole}
                options={[
                  { value: 'RESPONDER', label: t('auth.roles.RESPONDER') },
                  { value: 'COORDINATOR', label: t('auth.roles.COORDINATOR') },
                ]}
              />
              {newStaffRole === 'RESPONDER' && teams.length > 0 && <>
                <Select
                  label={t('admin.team')}
                  name="teamId"
                  placeholder={t('admin.chooseTeam')}
                  options={teams.map((team) => ({ value: team.id, label: team.name }))}
                />
                <small>{t('admin.teamHelp')}</small>
              </>}
              <label>{t('auth.password')}<input name="password" type="password" dir="ltr" minLength={8} maxLength={72} autoComplete="new-password" required /></label>
              <small>{t('admin.staffPasswordHelp')}</small>
              <Action>{t('admin.addStaff')}</Action>
            </fieldset>
          </form>
        </AdminModal>
      )}

      {modal?.type === 'deleteStaff' && (
        <AdminModal
          title={t('admin.deleteStaff')}
          subtitle={`${modal.account.displayName} · ${modal.account.email || modal.account.username}`}
          busy={busy}
          onClose={closeModal}
        >
          {notice?.error && <Banner tone="error">{notice.message}</Banner>}
          <p>{t('admin.confirmDeleteStaff')}</p>
          <button
            type="button"
            className="atlas-primary"
            disabled={locked}
            onClick={() => void run(() => api.deleteStaff(modal.account.id), 'staffDeleted', true, () => setModal(null))}
          >
            <span>{t('admin.confirmDelete')}</span>
            <span className="atlas-primary-icon"><AtlasArrow /></span>
          </button>
        </AdminModal>
      )}
    </div>
  )
}
