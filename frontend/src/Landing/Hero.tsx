import { useTranslation } from 'react-i18next'
import { Wordmark } from '../components/Wordmark'

export default function Hero() {
  const { t, i18n } = useTranslation()
  return (
    <div dir="ltr" className="flex flex-col items-start px-[5vw] pt-[max(6rem,12svh)] text-left">
      <h1 className="text-[clamp(2.75rem,9vw,8rem)] leading-none">
        <Wordmark />
      </h1>
      <p dir={i18n.dir()} className="mt-4 text-[clamp(1rem,1.6vw,1.25rem)] font-medium text-ink-800 ur:leading-[2.1]">
        <span className="block">{t('hero.taglineTop')}</span>
        <span className="block">{t('hero.taglineBottom')}</span>
      </p>
    </div>
  )
}
