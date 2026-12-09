import { useSyncExternalStore } from 'react'

const listeners = new Set<() => void>()
let open = false

function emit() {
  listeners.forEach((listener) => listener())
}

export function openVolunteerModal() {
  open = true
  emit()
}

export function closeVolunteerModal() {
  open = false
  emit()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

const snapshot = () => open

export const useVolunteerModal = () => useSyncExternalStore(subscribe, snapshot)
