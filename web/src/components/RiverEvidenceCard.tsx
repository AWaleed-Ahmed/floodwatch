import { useTranslation } from 'react-i18next'

const reports = [
  { kind: 'forecast', time: '2026-07-21T11:30:00+05:00', bulletin: '45' },
  { kind: 'observation', time: '2026-07-22T06:00:00+05:00', bulletin: '47' },
] as const

/** An official case study, deliberately independent of the selected forecast area. */
export function RiverEvidenceCard({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const { t, i18n } = useTranslation()
  const format = new Intl.DateTimeFormat(i18n.language === 'ur' ? 'ur-PK' : 'en-PK', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Karachi',
  })

  return (
    <details className="fw-card fw-decision fw-forecast-drill" open={defaultOpen}>
      <summary>{t('riverEvidence.title')}</summary>
      <p>{t('riverEvidence.context')}</p>
      <dl className="fw-decision-inputs">
        {reports.map(({ kind, time, bulletin }) => (
          <div key={kind}>
            <dt>{t(`riverEvidence.${kind}`)}</dt>
            <dd><time dateTime={time}>{format.format(new Date(time))} · <bdi>PKT</bdi></time></dd>
            <dd>
              <a className="fw-section-link" href={`https://ffd.pmd.gov.pk/bulletin/${bulletin}/download#page=4`}
                target="_blank" rel="noreferrer">
                {t(`riverEvidence.${kind}Link`)}
              </a>
            </dd>
          </div>
        ))}
      </dl>
      <p>{t('riverEvidence.check')}</p>
      <p>{t('riverEvidence.limit')}</p>
    </details>
  )
}
