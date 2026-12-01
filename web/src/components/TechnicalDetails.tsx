import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { DataStatus } from '../api/types'

export type TechnicalRow = { label: string; value: ReactNode; unit?: string }
export type TechnicalSource = { name: string; url?: string; licence?: string }

interface Props {
  /** Raw values, each with its unit. */
  values?: TechnicalRow[]
  /** Where the data comes from. */
  sources?: TechnicalSource[]
  /** When the data was fetched or last changed (ISO time). */
  updated?: string | null
  /** LIVE, CACHED (saved copy), SAMPLE or UNAVAILABLE. */
  status?: DataStatus
  /** One or two sentences on how the value is worked out. */
  method?: string
  /** Shown first when the details open, for example a coordinate pair. */
  note?: ReactNode
}

const ZONE = 'Asia/Karachi'

/**
 * The one place technical facts live. Pages show plain words; this collapsed block always uses the same four
 * groups in the same order (Values, Source, Freshness, Method), so a technical reader knows where to look.
 */
export function TechnicalDetails({ values, sources, updated, status, method, note }: Props) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language === 'ur' ? 'ur-PK' : 'en-PK'
  const time = updated
    ? new Intl.DateTimeFormat(locale, { timeZone: ZONE, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(updated))
    : null
  const hasFreshness = Boolean(time || status)

  return (
    <details className="atlas-tech">
      <summary>{t('tech.title')}</summary>
      <div className="atlas-tech-body">
        {note && <p className="atlas-tech-note">{note}</p>}
        {!!values?.length && (
          <section>
            <h4>{t('tech.values')}</h4>
            <dl>
              {values.map((row) => (
                <div key={row.label}>
                  <dt>{row.label}</dt>
                  <dd><bdi dir="ltr">{row.value}{row.unit && <> <small>{row.unit}</small></>}</bdi></dd>
                </div>
              ))}
            </dl>
          </section>
        )}
        {!!sources?.length && (
          <section>
            <h4>{t('tech.source')}</h4>
            <ul>
              {sources.map((source) => (
                <li key={source.name}>
                  {source.url ? <a href={source.url} target="_blank" rel="noreferrer"><bdi>{source.name}</bdi></a> : <bdi>{source.name}</bdi>}
                  {source.licence && <span className="atlas-tech-licence"> · <bdi>{source.licence}</bdi></span>}
                </li>
              ))}
            </ul>
          </section>
        )}
        {hasFreshness && (
          <section>
            <h4>{t('tech.freshness')}</h4>
            <dl>
              {time && <div><dt>{t('tech.updated')}</dt><dd><time dateTime={updated ?? undefined}>{time}</time> · <bdi>PKT</bdi></dd></div>}
              {status && <div><dt>{t('tech.status')}</dt><dd>{t('tech.statusText.' + status)}</dd></div>}
            </dl>
          </section>
        )}
        {method && (
          <section>
            <h4>{t('tech.method')}</h4>
            <p>{method}</p>
          </section>
        )}
      </div>
    </details>
  )
}
