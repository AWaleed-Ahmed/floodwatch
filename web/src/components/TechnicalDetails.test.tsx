import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TechnicalDetails } from './TechnicalDetails'

describe('TechnicalDetails', () => {
  it('keeps the groups in a fixed order: values, source, freshness, method', () => {
    render(
      <TechnicalDetails
        method="Straight-line distance."
        status="CACHED"
        updated="2026-12-01T10:00:00Z"
        sources={[{ name: 'OpenStreetMap', url: 'https://www.openstreetmap.org/copyright', licence: 'ODbL' }]}
        values={[{ label: 'Latitude', value: '33.65220', unit: '°N' }]}
      />,
    )
    const headings = screen.getAllByRole('heading', { level: 4 }).map((heading) => heading.textContent)
    expect(headings).toEqual(['Values', 'Source', 'Freshness', 'Method'])
    expect(screen.getByRole('link', { name: 'OpenStreetMap' }).getAttribute('href')).toBe('https://www.openstreetmap.org/copyright')
    expect(screen.getByText('Saved copy: the live service did not answer')).toBeTruthy()
  })

  it('leaves out groups with nothing to show', () => {
    render(<TechnicalDetails values={[{ label: 'Shelter ID', value: 'sh-1' }]} />)
    expect(screen.getAllByRole('heading', { level: 4 }).map((heading) => heading.textContent)).toEqual(['Values'])
  })
})
