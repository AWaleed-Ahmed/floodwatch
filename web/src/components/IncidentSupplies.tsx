import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../api/client'
import type { Allocation, Supply } from '../api/types'
import { Banner } from './Banner'

/** Supplies reserved for one incident, loaded when shown. */
export function IncidentSupplies({ incidentId }: { incidentId: string }) {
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
