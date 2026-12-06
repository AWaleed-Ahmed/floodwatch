import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { HelpRequestSummary } from '../api/types'

/** Practice arrival time: between 3 and 9 minutes after the request was sent. */
const MIN_MINUTES = 3
const SPAN_MINUTES = 7

/**
 * Minutes until the practice team "arrives". It is picked from the request's reference, so it looks
 * random but stays the same after a reload or on another device.
 */
export function arrivalMinutes(id: string): number {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return MIN_MINUTES + (hash % SPAN_MINUTES)
}

/** Counts down to the practice arrival and reports when help has arrived (or staff closed the case). */
export function useHelpArrival(request: HelpRequestSummary) {
  const minutes = arrivalMinutes(request.id)
  const sent = Date.parse(request.createdAt ?? request.updatedAt)
  const arriveAt = (Number.isNaN(sent) ? Date.now() : sent) + minutes * 60_000
  const [now, setNow] = useState(() => Date.now())
  const arrived = request.status === 'RESOLVED' || now >= arriveAt

  useEffect(() => {
    if (arrived) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [arrived])

  const left = Math.max(0, arriveAt - now)
  return { arrived, arriveAt, left, progress: 1 - left / (minutes * 60_000) }
}

const pad = (value: number) => String(value).padStart(2, '0')

/**
 * The resident's request card: a countdown until the (practice) team arrives, then "Help has arrived"
 * and "Relief given", with the four steps of the request underneath.
 */
export function HelpTracking({ request, onRefresh }: { request: HelpRequestSummary; onRefresh: () => void }) {
  const { t, i18n } = useTranslation()
  const { arrived, arriveAt, left, progress } = useHelpArrival(request)
  const time = new Intl.DateTimeFormat(i18n.language === 'ur' ? 'ur-PK' : 'en-PK', { timeStyle: 'short', timeZone: 'Asia/Karachi' })
  const updated = new Intl.DateTimeFormat(i18n.language === 'ur' ? 'ur-PK' : 'en-PK', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi',
  })
  const seconds = Math.ceil(left / 1000)
  const need = t('helpRequest.need.' + request.need)
  const people = t('helpRequest.peopleCount', { count: request.people })
  const steps = [
    { key: 'received', done: true },
    { key: 'onTheWay', done: true },
    { key: 'arrived', done: arrived },
    { key: 'relief', done: arrived },
  ]

  return (
    <section className="fw-help-track" data-arrived={arrived ? 'true' : undefined} aria-labelledby="help-status">
      <div className="fw-help-track-top">
        <h2 id="help-status">{t('helpRequest.tracking')}</h2>
        <button type="button" className="atlas-alert-link-button" onClick={onRefresh}>{t('helpRequest.refresh')}</button>
      </div>

      <div className="fw-help-arrival">
        <span className="fw-help-arrival-icon" aria-hidden="true">
          {arrived ? (
            <svg viewBox="0 0 24 24" width="22" height="22"><path d="m6 12.5 4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          ) : (
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 16V7a1 1 0 0 1 1-1h10v10" /><path d="M14 9h4l3 3.5V16h-7" /><circle cx="7.5" cy="17" r="1.8" /><circle cx="17" cy="17" r="1.8" />
            </svg>
          )}
        </span>
        <div className="fw-help-arrival-text" aria-live="polite">
          <p className="fw-help-arrival-label">{t(arrived ? 'helpRequest.arrival.arrived' : 'helpRequest.arrival.onTheWay')}</p>
          <p className="fw-help-arrival-sub">
            {arrived
              ? t('helpRequest.arrival.reliefGiven', { need, people })
              : t('helpRequest.arrival.eta', { time: time.format(new Date(arriveAt)) })}
          </p>
        </div>
        {!arrived && (
          <p className="fw-help-arrival-timer" role="timer" aria-label={t('helpRequest.arrival.timeLeft')}>
            <bdi dir="ltr">{pad(Math.floor(seconds / 60))}:{pad(seconds % 60)}</bdi>
          </p>
        )}
      </div>
      {!arrived && (
        <div className="fw-help-bar" aria-hidden="true"><span style={{ transform: `scaleX(${Math.min(1, Math.max(0, progress))})` }} /></div>
      )}

      <ol className="fw-help-steps">
        {steps.map((step) => (
          <li key={step.key} data-done={step.done ? 'true' : undefined}>
            <span className="fw-help-step-dot" aria-hidden="true" />
            <span>{t('helpRequest.arrival.steps.' + step.key)}</span>
            <span className="sr-only">{step.done ? t('helpRequest.arrival.done') : t('helpRequest.arrival.pending')}</span>
          </li>
        ))}
      </ol>

      <dl className="fw-help-facts">
        <div><dt>{t('helpRequest.needLabel')}</dt><dd>{need} · {people}</dd></div>
        <div><dt>{t('helpRequest.reference')}</dt><dd><bdi>{request.id}</bdi></dd></div>
        <div><dt>{t('common.updated')}</dt><dd><time dateTime={request.updatedAt}>{updated.format(new Date(request.updatedAt))} · <bdi>PKT</bdi></time></dd></div>
      </dl>
    </section>
  )
}
