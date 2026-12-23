import { useSyncExternalStore } from 'react'

export type Role = 'RESIDENT' | 'RESPONDER' | 'COORDINATOR' | 'ADMIN'

export interface Session {
  token: string
  expiresAt: string
  username: string
  displayName: string
  role: Role
  /** The responder's team; missing on sessions saved before this field existed. */
  teamId?: string | null
}

type AuthState = { session: Session | null; expired: boolean; ready: boolean }
const SESSION_KEY = 'fw.session'
const roles = new Set<Role>(['RESIDENT', 'RESPONDER', 'COORDINATOR', 'ADMIN'])
const listeners = new Set<() => void>()

function readStoredSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Session>
    if (
      typeof parsed.token !== 'string' || !parsed.token
      || typeof parsed.expiresAt !== 'string'
      || typeof parsed.username !== 'string'
      || typeof parsed.displayName !== 'string'
      || !roles.has(parsed.role as Role)
    ) {
      localStorage.removeItem(SESSION_KEY)
      return null
    }
    const expiresMs = Date.parse(parsed.expiresAt)
    if (Number.isNaN(expiresMs) || expiresMs <= Date.now()) {
      localStorage.removeItem(SESSION_KEY)
      return null
    }
    return parsed as Session
  } catch {
    return null
  }
}

function writeStoredSession(session: Session | null) {
  try {
    if (session) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    } else {
      localStorage.removeItem(SESSION_KEY)
    }
  } catch {
    /* ignore storage failures */
  }
}

let state: AuthState = { session: readStoredSession(), expired: false, ready: true }

function emit() {
  listeners.forEach((listener) => listener())
}

export function startSession(session: Session) {
  writeStoredSession(session)
  state = { session, expired: false, ready: true }
  emit()
}

export function endSession(reason: 'expired' | 'logout') {
  writeStoredSession(null)
  state = { session: null, expired: reason === 'expired', ready: true }
  emit()
}

export async function signOut() {
  endSession('logout')
}

export async function getAccessToken(): Promise<string | null> {
  if (!state.session) return null
  const expiresMs = Date.parse(state.session.expiresAt)
  if (Number.isNaN(expiresMs) || expiresMs <= Date.now()) {
    endSession('expired')
    return null
  }
  return state.session.token
}

export const getSession = () => state.session
const snapshot = () => state

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export const useAuth = () => useSyncExternalStore(subscribe, snapshot)
