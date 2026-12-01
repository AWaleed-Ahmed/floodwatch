import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { signIn } from '../test/session'
import { RequireRole } from './RequireRole'

function renderPage() {
  return render(
    <MemoryRouter>
      <RequireRole roles={['RESPONDER', 'COORDINATOR', 'ADMIN']}><p>Incident board</p></RequireRole>
    </MemoryRouter>,
  )
}

describe('RequireRole', () => {
  it('asks a signed-out visitor to log in and hides the page', () => {
    renderPage()
    expect(screen.getByRole('link', { name: 'Log in' }).getAttribute('href')).toBe('/login')
    expect(screen.queryByText('Incident board')).toBeNull()
  })

  it('blocks a resident from a staff page', () => {
    signIn('RESIDENT')
    renderPage()
    expect(screen.queryByText('Incident board')).toBeNull()
  })

  it('shows the page to an allowed role', () => {
    signIn('RESPONDER')
    renderPage()
    expect(screen.getByText('Incident board')).toBeTruthy()
  })
})
