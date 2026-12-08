import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { HelpRequestSummary } from '../api/types'
import { HelpTracking } from './HelpTracking'

const request = {
  id: 'request-1', status: 'OPEN', people: 2, need: 'RESCUE',
  updatedAt: '2026-12-07T06:00:00Z',
} as const satisfies HelpRequestSummary

describe('HelpTracking', () => {
  it('shows only recorded practice statuses, never inferred arrival or aid', () => {
    const refresh = vi.fn()
    const { rerender } = render(<HelpTracking request={request} onRefresh={refresh} />)
    expect(screen.getByText('Received', { exact: true })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /refresh/i }))
    expect(refresh).toHaveBeenCalledOnce()
    rerender(<HelpTracking request={{ ...request, status: 'ASSIGNED' }} onRefresh={refresh} />)
    expect(screen.getByText('Team assigned', { exact: true })).toBeTruthy()
    rerender(<HelpTracking request={{ ...request, status: 'RESOLVED' }} onRefresh={refresh} />)
    expect(screen.getByText('Closed', { exact: true })).toBeTruthy()
    expect(screen.queryByRole('timer')).toBeNull()
    expect(screen.queryByText(/on the way|arrival|has arrived|relief has been given/i)).toBeNull()
  })
})
