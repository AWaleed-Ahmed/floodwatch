import { useEffect, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { ApiError, api } from '../api/client'
import { useAuth } from '../api/session'
import { isMeaningfulText } from '../lib/textCheck'
import { AtlasArrow } from './AtlasUtility'
import { Banner } from './Banner'

export function VolunteerRegisterModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const { session } = useAuth()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ message: string; error?: boolean } | null>(null)

  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented) return
      if (event.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, busy, onClose])

  if (!open) return null

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const data = new FormData(form)
    const name = String(data.get('name') ?? '').trim()
    const phone = String(data.get('phone') ?? '').trim()
    const skills = String(data.get('skills') ?? '')
      .split(/[,،]/)
      .map((item) => item.trim())
      .filter(Boolean)
    const available = data.has('available')

    if (!isMeaningfulText(name) || skills.some((skill) => !isMeaningfulText(skill))) {
      setNotice({ message: t('common.invalidText'), error: true })
      return
    }

    setBusy(true)
    setNotice(null)
    try {
      await api.registerVolunteer({ name, phone, skills, available })
      form.reset()
      setNotice({ message: t('relief.volunteerRegistered') })
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0
      const isValidation = status === 400 || status === 422
      const message = isValidation && error instanceof ApiError && i18n.language !== 'ur'
        ? error.message
        : t(isValidation ? 'relief.checkValues' : 'relief.writeFailed')
      setNotice({ message, error: true })
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <div className="fw-auth-backdrop fw-admin-backdrop" onClick={() => { if (!busy) onClose() }}>
      <div
        className="fw-auth-dialog fw-admin-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fw-volunteer-register-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="fw-auth-dialog-head">
          <div className="fw-admin-dialog-head">
            <h2 id="fw-volunteer-register-title">{t('relief.registerVolunteer')}</h2>
            <p className="fw-admin-dialog-sub">{t('relief.registerVolunteerNote')}</p>
          </div>
          <button
            type="button"
            className="fw-auth-close"
            onClick={() => { if (!busy) onClose() }}
            disabled={busy}
            aria-label={t('menu.close')}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="fw-admin-modal-body">
          {notice && <Banner tone={notice.error ? 'error' : 'info'}>{notice.message}</Banner>}
          <form className="atlas-relief-tool" onSubmit={(event) => void handleSubmit(event)}>
            <fieldset disabled={busy}>
              <label>{t('relief.name')}<input name="name" defaultValue={session?.displayName ?? ''} maxLength={80} required /></label>
              <label>{t('relief.phone')}<input name="phone" type="tel" maxLength={20} dir="ltr" required /></label>
              <label>{t('relief.skills')}<input name="skills" /></label>
              <label className="atlas-relief-check"><input name="available" type="checkbox" defaultChecked />{t('relief.volunteerAvailable')}</label>
              <button type="submit" className="atlas-primary">
                <span>{t('relief.registerVolunteer')}</span>
                <span className="atlas-primary-icon"><AtlasArrow /></span>
              </button>
            </fieldset>
          </form>
        </div>
      </div>
    </div>,
    document.body,
  )
}
