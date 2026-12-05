import { useEffect, useSyncExternalStore } from 'react'
import { api, readCached } from '../api/client'
import type { Area } from '../api/types'
import { nearest, useUserLocation } from '../lib/location'

const KEY = 'floodwatch.areaId'
const NO_AREAS: Area[] = []

type Store = { areas: Area[] | null; areaId: string | null; error: string | null; locatedAt: number | null }

function readSaved(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

function save(id: string) {
  try {
    localStorage.setItem(KEY, id)
  } catch {
    /* private mode: just don't remember */
  }
}

/* The sector list saved last time is shown at once; the fresh list replaces it when it arrives. */
let store: Store = { areas: readCached<Area[]>('/areas')?.d ?? null, areaId: readSaved(), error: null, locatedAt: null }
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

function update(next: Partial<Store>) {
  store = { ...store, ...next }
  listeners.forEach((listener) => listener())
}

/** Loads the sectors once for the whole app; call again after an admin adds or removes one. */
export function reloadAreas() {
  loading = api.areas()
    .then((list) => {
      const kept = store.areaId && list.some((a) => a.id === store.areaId) ? store.areaId : list[0]?.id ?? null
      update({ areas: list, areaId: kept, error: null })
    })
    .catch((e: Error) => {
      // Keep the failed attempt so pages mounting later don't retry in a loop; reloadAreas() tries again.
      update({ error: e.message })
    })
  return loading
}

/**
 * The sector the user is looking at, shared by the header and every page. After each location check the
 * nearest sector is chosen once; the user can still pick another one, and that choice is remembered.
 */
export function useSelectedArea() {
  const current = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    () => store,
    () => store,
  )
  const location = useUserLocation()

  useEffect(() => {
    if (!loading) void reloadAreas()
  }, [])

  const checkedAt = location.status === 'ready' ? location.checkedAt : null
  const point = location.status === 'ready' ? location.point : null
  useEffect(() => {
    if (checkedAt === null || !point || !current.areas || store.locatedAt === checkedAt) return
    const closest = nearest(point, current.areas)
    update({ locatedAt: checkedAt, ...(closest ? { areaId: closest.id } : {}) })
    if (closest) save(closest.id)
  }, [checkedAt, point, current.areas])

  const setAreaId = (id: string) => {
    update({ areaId: id })
    save(id)
  }

  return {
    areas: current.areas ?? NO_AREAS,
    areaId: current.areaId,
    setAreaId,
    error: current.error,
    loading: current.areas === null && current.error === null,
  }
}

/** Test helper: forget the loaded sectors. */
export function resetSelectedArea() {
  loading = null
  store = { areas: null, areaId: readSaved(), error: null, locatedAt: null }
}
