import { useSyncExternalStore } from 'react'

export type AuthModalMode = 'signin' | 'signup'

interface AuthModalState {
  open: boolean
  mode: AuthModalMode
}

let state: AuthModalState = { open: false, mode: 'signin' }
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot() {
  return state
}

export function openAuthModal(initialMode: AuthModalMode = 'signin') {
  state = { open: true, mode: initialMode }
  emit()
}

export function closeAuthModal() {
  if (!state.open) return
  state = { ...state, open: false }
  emit()
}

export function useAuthModal() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
