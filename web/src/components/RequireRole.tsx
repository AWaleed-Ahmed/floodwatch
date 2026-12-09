import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth, type Role } from '../api/session'
import { openAuthModal } from '../hooks/useAuthModal'
import { Banner } from './Banner'

export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { session, expired, ready } = useAuth()
  const { t } = useTranslation()

  if (!ready) return <Banner tone="info">{t('common.loading')}</Banner>
  if (!session) {
    return (
      <Banner tone="info">
        {t(expired ? 'auth.expired' : 'auth.requiredForPage')}{' '}
        <button type="button" onClick={() => openAuthModal()} className="cursor-pointer font-semibold underline">{t('menu.login')}</button>
      </Banner>
    )
  }
  if (!roles.includes(session.role)) return <Banner tone="warn">{t('auth.forbidden')}</Banner>
  return children
}
