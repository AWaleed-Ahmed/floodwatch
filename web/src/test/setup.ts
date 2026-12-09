import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'
import { clearApiCache } from '../api/client'
import { endSession } from '../api/session'
import '../i18n'

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

afterEach(() => {
  cleanup()
  endSession('logout')
  clearApiCache()
})
