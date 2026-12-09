import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { ApiError, api } from '../api/client'
import type { AlertRule, Area, RiskLevel, Shelter, ShelterFields, ShelterStatus } from '../api/types'
import { SelectChevron } from '../components/AreaPicker'
import { AtlasArrow } from '../components/AtlasUtility'
import { Banner } from '../components/Banner'
import { reloadAreas } from '../hooks/useSelectedArea'
import { slowNetwork } from '../lib/network'

const sections = ['areas', 'shelters', 'rules', 'demo', 'users'] as const
type Section = typeof sections[number]
const riskLevels: RiskLevel[] = ['LOW', 'MEDIUM', 'HIGH']
const shelterStatuses: ShelterStatus[] = ['OPEN', 'FULL', 'CLOSED', 'UNCONFIRMED']
const text = (data: FormData, name: string) => String(data.get(name) ?? '').trim()

function Select({ label, name, initial = '', children }: { label: string; name: string; initial?: string; children: ReactNode }) {
  return (
    <label className="atlas-area-control"><span>{label}</span><span className="atlas-select">
      <select name={name} defaultValue={initial} required>{children}</select><SelectChevron />
    </span></label>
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

export function AdminPage() {
  const { t, i18n } = useTranslation()
  const [section, setSection] = useState<Section>('areas')
  const [areas, setAreas] = useState<Area[] | null>(null)
  const [shelters, setShelters] = useState<Shelter[] | null>(null)
  const [rules, setRules] = useState<AlertRule[] | null>(null)
  const [shelterArea, setShelterArea] = useState('')
  const [failed, setFailed] = useState<Section[]>([])
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ message: string; error?: boolean } | null>(null)
  const locked = loading || busy
  const areaList = areas ?? []
  const areaName = (id: string) => areaList.find((area) => area.id === id)?.name ?? id

  useEffect(() => {
    let current = true
    void Promise.allSettled([api.areas(), api.shelters(), api.alertRules()] as const).then(([areas, shelters, rules]) => {
      if (!current) return
      if (areas.status === 'fulfilled') setAreas(areas.value)
      if (shelters.status === 'fulfilled') setShelters(shelters.value)
      if (rules.status === 'fulfilled') setRules(rules.value)
      const results = [areas, shelters, rules]
      setFailed(sections.slice(0, 3).filter((_, index) => results[index].status !== 'fulfilled'))
      setRevision((value) => value + 1)
      setLoading(false)
    })
    return () => { current = false }
  }, [attempt])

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

  function submit(event: FormEvent<HTMLFormElement>, work: (data: FormData) => Promise<unknown>, success: string, { reset = false, reload = true } = {}) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    void run(() => work(data), success, reload, reset ? () => form.reset() : undefined)
  }

  function areaField(initial?: string) {
    return (
      <Select label={t('common.area')} name="area" initial={initial}>
        <option value="">{t('admin.chooseArea')}</option>
        {areaList.map((area) => <option key={area.id} value={area.id}>{area.name}</option>)}
      </Select>
    )
  }

  function riskField(label: string, initial: RiskLevel) {
    return (
      <Select label={label} name="level" initial={initial}>
        {riskLevels.map((level) => <option key={level} value={level}>{t('risk.level.' + level)}</option>)}
      </Select>
    )
  }

  function shelterFields(shelter?: Shelter) {
    return (
      <>
        {areaField(shelter?.areaId)}
        <LocationFields item={shelter} />
        <label>{t('admin.capacity')}<input name="capacity" type="number" min={0} max={100000} step={1} defaultValue={shelter?.capacity} required /></label>
        <Select label={t('admin.status')} name="status" initial={shelter?.status ?? 'UNCONFIRMED'}>
          {shelterStatuses.map((status) => <option key={status} value={status}>{t('shelterStatus.' + status)}</option>)}
        </Select>
        <label>{t('admin.contact')}<input name="contact" maxLength={60} defaultValue={shelter?.contact} /></label>
        <label className="atlas-relief-check"><input type="checkbox" name="sample" defaultChecked={shelter?.sample ?? false} />{t('admin.sample')}</label>
      </>
    )
  }

  const sectionFailed = section === 'users' || section === 'demo' ? false
    : section === 'areas' ? failed.includes('areas')
      : failed.includes('areas') || failed.includes(section)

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
          {sections.map((item) => <button type="button" key={item} aria-pressed={item === section} disabled={busy} onClick={() => {
            setNotice(null)
            setSection(item)
          }}>{t('admin.' + item)}</button>)}
        </div>
      </div>
      {notice && <Banner tone={notice.error ? 'error' : 'info'}>{notice.message}</Banner>}
      {loading && <p role="status" className="atlas-incident-note">{t('common.loading')}</p>}
      {sectionFailed && <Banner tone="error">{t('admin.loadFailed')}</Banner>}

      {section === 'areas' && (
        <section className="atlas-relief-section" aria-label={t('admin.areas')}>
          <details className="atlas-relief-tool">
            <summary>{t('admin.addArea')}</summary>
            <form onSubmit={(event) => submit(event, (data) => api.createArea({ id: text(data, 'id'), ...areaPayload(data) }), 'saved', { reset: true })}>
              <fieldset disabled={locked || sectionFailed}>
                <label>{t('admin.areaId')}<input name="id" dir="ltr" pattern="[a-z0-9\\-]{2,40}" maxLength={40} required /><small>{t('admin.areaIdHelp')}</small></label>
                <LocationFields />
                <label>{t('admin.river')}<input name="river" minLength={2} maxLength={80} required /></label>
                <Action>{t('admin.addArea')}</Action>
              </fieldset>
            </form>
          </details>
          {areas && !areas.length && <p>{t('admin.noAreas')}</p>}
          {!!areaList.length && <ul className="atlas-relief-list">{areaList.map((area) => (
            <li key={area.id}>
              <div className="atlas-relief-row"><h3 dir="auto">{area.name}</h3><p><bdi>{area.id}</bdi> · <bdi>{area.riverName}</bdi></p></div>
              <details className="atlas-relief-tool atlas-relief-tool-inline">
                <summary>{t('admin.edit')}</summary>
                <form key={revision} onSubmit={(event) => submit(event, (data) => api.updateArea(area.id, areaPayload(data)), 'saved')}>
                  <fieldset disabled={locked || sectionFailed}>
                    <LocationFields item={area} />
                    <label>{t('admin.river')}<input name="river" defaultValue={area.riverName} minLength={2} maxLength={80} required /></label>
                    <Action>{t('admin.save')}</Action>
                  </fieldset>
                </form>
                <DeleteControl locked={locked || sectionFailed} action={() => void run(() => api.deleteArea(area.id), 'deleted')} />
              </details>
            </li>
          ))}</ul>}
        </section>
      )}

      {section === 'shelters' && (
        <section className="atlas-relief-section" aria-label={t('admin.shelters')}>
          {!loading && !sectionFailed && !areaList.length && <p>{t('admin.noAreas')}</p>}
          <details className="atlas-relief-tool">
            <summary>{t('admin.addShelter')}</summary>
            <form onSubmit={(event) => submit(event, (data) => api.createShelter(shelterPayload(data)), 'saved', { reset: true })}>
              <fieldset disabled={locked || sectionFailed || !areaList.length}>
                {shelterFields()}
                <Action>{t('admin.addShelter')}</Action>
              </fieldset>
            </form>
          </details>
          {shelters && !shelters.length && <p>{t('admin.noShelters')}</p>}
          {!!shelters?.length && (
            <label className="atlas-area-control atlas-admin-filter"><span>{t('admin.filterSector')}</span><span className="atlas-select">
              <select value={shelterArea} onChange={(event) => setShelterArea(event.target.value)}>
                <option value="">{t('admin.allSectors', { count: shelters.length })}</option>
                {areaList.filter((area) => shelters.some((shelter) => shelter.areaId === area.id)).map((area) => (
                  <option key={area.id} value={area.id}>{area.name}</option>
                ))}
              </select><SelectChevron />
            </span></label>
          )}
          {!!shelters?.length && <ul className="atlas-relief-list">{shelters.filter((shelter) => !shelterArea || shelter.areaId === shelterArea).map((shelter) => (
            <li key={shelter.id}>
              <div className="atlas-relief-row"><h3 dir="auto">{shelter.name}</h3><p><bdi>{areaName(shelter.areaId)}</bdi> · {t('shelterStatus.' + shelter.status)}{shelter.sample && ' · ' + t('admin.sampleShort')}</p></div>
              <form key={'status-' + revision} className="atlas-admin-quick-status" onSubmit={(event) => submit(event, (data) => api.updateShelter(shelter.id, { ...shelterFieldsOf(shelter), status: text(data, 'status') as ShelterStatus }), 'saved')}>
                <fieldset disabled={locked || sectionFailed}>
                  <Select label={t('admin.quickStatus')} name="status" initial={shelter.status}>
                    {shelterStatuses.map((status) => <option key={status} value={status}>{t('shelterStatus.' + status)}</option>)}
                  </Select>
                  <Action>{t('admin.setStatus')}</Action>
                </fieldset>
              </form>
              <details className="atlas-relief-tool atlas-relief-tool-inline">
                <summary>{t('admin.edit')}</summary>
                <form key={revision} onSubmit={(event) => submit(event, (data) => api.updateShelter(shelter.id, shelterPayload(data)), 'saved')}>
                  <fieldset disabled={locked || sectionFailed || !areaList.length}>
                    {shelterFields(shelter)}
                    <Action>{t('admin.save')}</Action>
                  </fieldset>
                </form>
                <DeleteControl locked={locked || sectionFailed} action={() => void run(() => api.deleteShelter(shelter.id), 'deleted')} />
              </details>
            </li>
          ))}</ul>}
        </section>
      )}

      {section === 'rules' && (
        <section className="atlas-relief-section" aria-label={t('admin.rules')}>
          <p>{t('admin.ruleHelp')}</p>
          {!loading && !sectionFailed && !areaList.length && <p>{t('admin.noAreas')}</p>}
          {!!rules && !!areaList.length && <ul className="atlas-relief-list">{areaList.map((area) => {
            const rule = rules.find((rule) => rule.areaId === area.id)
            return (
              <li key={area.id}>
                <div className="atlas-relief-row"><h3 dir="auto">{area.name}</h3><p>{t(!rule ? 'admin.noRule' : rule.enabled ? 'admin.enabled' : 'admin.disabled')}{rule && ' · ' + t('risk.level.' + rule.minLevel)}</p></div>
                <form className="atlas-relief-tool" key={revision} onSubmit={(event) => submit(event, (data) => api.saveAlertRule(area.id, text(data, 'level') as RiskLevel, data.has('enabled')), 'saved')}>
                  <fieldset disabled={locked || sectionFailed}>
                    {riskField(t('alerts.minimumLevel'), rule?.minLevel ?? 'MEDIUM')}
                    <label className="atlas-relief-check"><input type="checkbox" name="enabled" defaultChecked={rule?.enabled ?? false} />{t('admin.enableRule')}</label>
                    <Action>{t('admin.saveRule')}</Action>
                  </fieldset>
                </form>
              </li>
            )
          })}</ul>}
        </section>
      )}

      {section === 'demo' && (
        <section className="atlas-relief-section" aria-label={t('admin.demo')}>
          <Banner tone="info">{t('admin.demoHelp')}</Banner>
          {!loading && !sectionFailed && !areaList.length && <p>{t('admin.noAreas')}</p>}
          <form className="atlas-relief-tool" onSubmit={(event) => submit(event, (data) => api.sendDemoAlert(text(data, 'area'), text(data, 'level') as RiskLevel), 'demoSent', { reload: false })}>
            <fieldset disabled={locked || sectionFailed || !areaList.length}>
              {areaField()}
              {riskField(t('admin.demoLevel'), 'HIGH')}
              <Action>{t('admin.sendDemo')}</Action>
            </fieldset>
          </form>
          <Link to="/alerts" className="atlas-auth-text-link">{t('alerts.inbox')} <AtlasArrow /></Link>
        </section>
      )}

      {section === 'users' && (
        <section className="atlas-relief-section" aria-label={t('admin.users')}>
          <p>{t('admin.usersHelp')}</p>
          <details className="atlas-relief-tool" open>
            <summary>{t('admin.addStaff')}</summary>
            <form onSubmit={(event) => submit(event, (data) => api.createStaff({
              email: text(data, 'email'),
              password: String(data.get('password') ?? ''),
              displayName: text(data, 'displayName'),
              role: text(data, 'role') as 'RESPONDER' | 'COORDINATOR',
            }), 'staffCreated', { reset: true, reload: false })}>
              <fieldset disabled={busy}>
                <label>{t('auth.email')}<input name="email" type="email" dir="ltr" maxLength={254} required /></label>
                <label>{t('admin.name')}<input name="displayName" minLength={2} maxLength={100} required /></label>
                <Select label={t('admin.staffRole')} name="role" initial="RESPONDER">
                  <option value="RESPONDER">{t('auth.roles.RESPONDER')}</option>
                  <option value="COORDINATOR">{t('auth.roles.COORDINATOR')}</option>
                </Select>
                <label>{t('auth.password')}<input name="password" type="password" dir="ltr" minLength={8} maxLength={72} autoComplete="new-password" required /></label>
                <small>{t('admin.staffPasswordHelp')}</small>
                <Action>{t('admin.addStaff')}</Action>
              </fieldset>
            </form>
          </details>
        </section>
      )}
    </div>
  )
}
