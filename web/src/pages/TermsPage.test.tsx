import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import i18n, { loadUrdu } from '../i18n'
import { TERMS_VERSION } from '../lib/terms'
import { TermsPage } from './TermsPage'

describe('TermsPage', () => {
  it('says plainly that FloodWatch is an educational prototype, how emails work and how to stop them', () => {
    render(<MemoryRouter><TermsPage /></MemoryRouter>)
    expect(screen.getByRole('heading', { level: 1, name: 'Terms of Service' })).toBeTruthy()
    expect(screen.getByText(`Version ${TERMS_VERSION}`)).toBeTruthy()
    const text = document.body.textContent ?? ''
    expect(text).toContain('It is not an official flood warning service.')
    expect(text).toContain('Pakistan Meteorological Department (PMD)')
    expect(text).toContain('Rescue 1122')
    expect(text).toContain('Emails are off by default.')
    expect(text).toContain('You can turn them on separately on the Alerts page.')
    expect(text).toContain('delivery provider')
    expect(screen.getByRole('heading', { name: 'How to stop email alerts' })).toBeTruthy()
    expect(text).toContain('"Stop these emails" link')
  })

  it('has an Urdu version', async () => {
    await loadUrdu()
    await i18n.changeLanguage('ur')
    try {
      render(<MemoryRouter><TermsPage /></MemoryRouter>)
      expect(screen.getByRole('heading', { level: 1, name: 'شرائطِ استعمال' })).toBeTruthy()
      expect(document.body.textContent).toContain('ریسکیو 1122')
    } finally {
      await i18n.changeLanguage('en')
    }
  })
})
