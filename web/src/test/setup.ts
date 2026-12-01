import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'
import { endSession } from '../api/session'
import '../i18n'

afterEach(() => {
  cleanup()
  endSession('logout')
})
