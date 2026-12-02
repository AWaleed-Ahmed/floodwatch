import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'
import { clearApiCache } from '../api/client'
import { endSession } from '../api/session'
import '../i18n'

afterEach(() => {
  cleanup()
  endSession('logout')
  clearApiCache()
})
