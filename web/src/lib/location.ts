import { useSyncExternalStore } from 'react'
import { distanceKm } from './distance'

export type Point = { lat: number; lon: number }
export type LocationState =
  | { status: 'idle' }
  | { status: 'locating' }
  | { status: 'ready'; point: Point; source: 'demo' | 'device'; checkedAt: number }
  | { status: 'denied' | 'unavailable' | 'outside' }

/** Same bounding box the backend checks (IncidentLimits). */
export const insidePakistan = ({ lat, lon }: Point) => lat >= 23.5 && lat <= 37.1 && lon >= 60.8 && lon <= 77.9

/** VITE_DEMO_LOCATION="lat,lon" stands in for GPS during the demo; empty means ask the browser. */
export function parseDemoLocation(value: string | undefined): Point | null {
  const match = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(value ?? '')
  if (!match) return null
  const point = { lat: Number(match[1]), lon: Number(match[2]) }
  return insidePakistan(point) ? point : null
}

const DEMO = parseDemoLocation(import.meta.env.VITE_DEMO_LOCATION)
/** Rounded to about 10 m, so the exact position never leaves the device in full precision. */
const round = (value: number) => Math.round(value * 1e4) / 1e4

let state: LocationState = { status: 'idle' }
const listeners = new Set<() => void>()

function set(next: LocationState) {
  state = next
  listeners.forEach((listener) => listener())
}

/** Finds the user: the demo point when configured, otherwise the browser's location (it asks for permission). */
export function locate() {
  if (state.status === 'locating') return
  if (DEMO) {
    set({ status: 'ready', point: DEMO, source: 'demo', checkedAt: Date.now() })
    return
  }
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    set({ status: 'unavailable' })
    return
  }
  set({ status: 'locating' })
  navigator.geolocation.getCurrentPosition(
    (position) => {
      const point = { lat: round(position.coords.latitude), lon: round(position.coords.longitude) }
      set(insidePakistan(point) ? { status: 'ready', point, source: 'device', checkedAt: Date.now() } : { status: 'outside' })
    },
    (error) => set({ status: error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable' }),
    { timeout: 10000, maximumAge: 60000 },
  )
}

/** Starts a location check the first time any page asks for it. */
export function useUserLocation(): LocationState {
  const current = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
    () => state,
  )
  if (current.status === 'idle') queueMicrotask(locate)
  return current
}

/** The area whose centre is closest to the point. */
export function nearest<T extends { latitude: number; longitude: number }>(point: Point, places: T[]): T | undefined {
  let best: T | undefined
  let bestKm = Infinity
  for (const place of places) {
    const km = distanceKm(point, { lat: place.latitude, lon: place.longitude })
    if (km < bestKm) {
      best = place
      bestKm = km
    }
  }
  return best
}

/** Test helper: forget the last check. */
export function resetLocation() {
  set({ status: 'idle' })
}
