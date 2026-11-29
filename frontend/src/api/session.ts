import { useSyncExternalStore } from 'react'

export type Role = 'RESIDENT' | 'RESPONDER' | 'COORDINATOR' | 'ADMIN'

export interface Session {
  token: string
  expiresAt: string
  username: string
  displayName: string
  role: Role
}

type AuthState = { session: Session | null; expired: boolean }
const KEY = 'floodwatch.session'
const listeners = new Set<() => void>()
let expiry: ReturnType<typeof setTimeout> | undefined

function restoreSession(): AuthState {
  try {
    const saved = sessionStorage.getItem(KEY)
    if (saved) {
      const session = JSON.parse(saved) as Session
      if (session?.token && Date.parse(session.expiresAt) > Date.now()) return { session, expired: false }
      sessionStorage.removeItem(KEY)
      return { session: null, expired: true }
    }
  } catch {
    // The session still works in memory when browser storage is unavailable.
  }
  return { session: null, expired: false }
}

let state = restoreSession()

function scheduleExpiry() {
  clearTimeout(expiry)
  if (state.session) {
    expiry = setTimeout(() => endSession('expired'), Math.max(0, Date.parse(state.session.expiresAt) - Date.now()))
  }
}

function update(next: AuthState) {
  state = next
  try {
    if (next.session) sessionStorage.setItem(KEY, JSON.stringify(next.session))
    else sessionStorage.removeItem(KEY)
  } catch {
    // Keep the current tab usable even if storage is blocked.
  }
  scheduleExpiry()
  listeners.forEach((listener) => listener())
}

export function startSession(session: Session) {
  update({ session, expired: false })
}

export function endSession(reason: 'expired' | 'logout') {
  update({ session: null, expired: reason === 'expired' })
}

export const getSession = () => state.session
const snapshot = () => state
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export const useAuth = () => useSyncExternalStore(subscribe, snapshot)

scheduleExpiry()
