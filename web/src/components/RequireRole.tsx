import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { useAuth, type Role } from '../api/session'
import { Banner } from './Banner'

export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { session, expired, ready } = useAuth()
  const { t } = useTranslation()
  const { pathname, search } = useLocation()

  if (!ready) return <Banner tone="info">{t('common.loading')}</Banner>
  if (!session) {
    return (
      <Banner tone="info">
        {t(expired ? 'auth.expired' : 'auth.requiredForPage')}{' '}
        <Link to="/login" state={{ from: pathname, search }} className="font-semibold underline">{t('menu.login')}</Link>
      </Banner>
    )
  }
  if (!roles.includes(session.role)) return <Banner tone="warn">{t('auth.forbidden')}</Banner>
  return children
}
