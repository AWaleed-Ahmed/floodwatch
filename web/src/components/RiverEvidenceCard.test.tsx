import { render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import i18n, { loadUrdu } from '../i18n'
import { RiverEvidenceCard } from './RiverEvidenceCard'

describe('RiverEvidenceCard', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en')
  })

  it('labels the archive as historical and links the distinct forecast and observation', () => {
    render(<RiverEvidenceCard />)
    const details = screen.getByText('Real river example: Kabul River at Nowshera').closest('details')!
    expect(details.open).toBe(false)
    details.open = true
    expect(within(details).getByRole('link', { name: 'Open the forecast bulletin (PDF)' }).getAttribute('href'))
      .toBe('https://ffd.pmd.gov.pk/bulletin/45/download#page=4')
    expect(within(details).getByRole('link', { name: 'Open the next day’s observation (PDF)' }).getAttribute('href'))
      .toBe('https://ffd.pmd.gov.pk/bulletin/47/download#page=4')
    expect([...details.querySelectorAll('time')].map((time) => time.dateTime))
      .toEqual(['2026-07-21T11:30:00+05:00', '2026-07-22T06:00:00+05:00'])
    expect(within(details).getByText(/not a live warning/)).toBeTruthy()
    expect(within(details).getByText(/does not measure FloodWatch’s forecast accuracy/)).toBeTruthy()
  })

  it('renders Urdu labels while retaining explicit PKT timestamps', async () => {
    await loadUrdu()
    await i18n.changeLanguage('ur')
    render(<RiverEvidenceCard />)
    expect(screen.getByText('حقیقی دریائی مثال: نوشہرہ میں دریائے کابل')).toBeTruthy()
    expect(screen.getByText('دریائی بہاؤ کی پیمائش ہوئی')).toBeTruthy()
    expect(screen.getAllByText('PKT')).toHaveLength(2)
  })
})
