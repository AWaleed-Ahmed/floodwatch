import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { Role } from '../api/session'
import { signIn } from '../test/session'
import { AtlasHeader } from './AtlasHeader'

function navLinks(role?: Role) {
  if (role) signIn(role)
  render(<MemoryRouter><AtlasHeader /></MemoryRouter>)
  const nav = screen.getByRole('navigation')
  return within(nav).getAllByRole('link').map((link) => link.getAttribute('href'))
}

const PUBLIC = ['/dashboard', '/risk', '/shelters', '/safety']

describe('AtlasHeader navigation', () => {
  it('shows public pages and Request help to a visitor', () => {
    expect(navLinks()).toEqual([...PUBLIC, '/request-help'])
  })

  it('adds Alerts for a resident', () => {
    expect(navLinks('RESIDENT')).toEqual([...PUBLIC, '/request-help', '/alerts'])
  })

  it('shows incidents and relief to a responder, but not admin tools', () => {
    expect(navLinks('RESPONDER')).toEqual([...PUBLIC, '/incidents', '/relief'])
  })

  it('shows every staff page to an admin', () => {
    expect(navLinks('ADMIN')).toEqual([...PUBLIC, '/alerts', '/incidents', '/relief', '/admin'])
  })

  it('changes Log in to Account once signed in', () => {
    signIn('COORDINATOR')
    render(<MemoryRouter><AtlasHeader /></MemoryRouter>)
    expect(screen.getByRole('link', { name: 'Account' })).toBeTruthy()
  })
})
