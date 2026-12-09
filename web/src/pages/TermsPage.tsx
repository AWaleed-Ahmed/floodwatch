import { useTranslation } from 'react-i18next'
import { TERMS_VERSION } from '../lib/terms'

const SECTIONS = ['prototype', 'emails', 'stop', 'data', 'changes'] as const

/** The Terms of Service residents accept by signing up. The version matches the one the API records. */
export function TermsPage() {
  const { t } = useTranslation()
  return (
    <article className="atlas-terms max-w-3xl" aria-labelledby="terms-title">
      <h1 id="terms-title" className="font-display text-[clamp(2.25rem,5vw,3.5rem)] leading-tight tracking-[-0.02em] text-ink-950 ur:leading-[1.8] ur:tracking-normal">
        {t('terms.title')}
      </h1>
      <p className="mt-2 text-sm text-ink-600">{t('terms.version', { version: TERMS_VERSION })}</p>
      <p className="mt-6 text-lg text-ink-800">{t('terms.intro')}</p>
      {SECTIONS.map((key) => (
        <section key={key} className="mt-8" aria-labelledby={`terms-${key}`}>
          <h2 id={`terms-${key}`} className="text-xl font-semibold text-ink-950">{t(`terms.${key}.title`)}</h2>
          <p className="mt-2 text-ink-800">{t(`terms.${key}.body`)}</p>
        </section>
      ))}
    </article>
  )
}
