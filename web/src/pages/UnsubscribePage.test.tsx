import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError } from '../api/client'
import { UnsubscribePage } from './UnsubscribePage'

function open(url: string) {
  render(<MemoryRouter initialEntries={[url]}><UnsubscribePage /></MemoryRouter>)
}

describe('UnsubscribePage', () => {
  afterEach(() => vi.restoreAllMocks())

  it('turns email alerts off with the token from the link', async () => {
    const unsubscribe = vi.spyOn(api, 'unsubscribeEmail').mockResolvedValue(undefined)
    open('/unsubscribe?token=abc.def')
    expect(await screen.findByText(/Email alerts are off/)).toBeTruthy()
    expect(unsubscribe).toHaveBeenCalledWith('abc.def')
  })

  it('explains an invalid link', async () => {
    vi.spyOn(api, 'unsubscribeEmail').mockRejectedValue(new ApiError(400, 'bad'))
    open('/unsubscribe?token=forged')
    expect(await screen.findByText('This unsubscribe link is not valid or is incomplete.')).toBeTruthy()
  })

  it('does not call the API without a token', () => {
    const unsubscribe = vi.spyOn(api, 'unsubscribeEmail')
    open('/unsubscribe')
    expect(screen.getByText('This unsubscribe link is not valid or is incomplete.')).toBeTruthy()
    expect(unsubscribe).not.toHaveBeenCalled()
  })
})
