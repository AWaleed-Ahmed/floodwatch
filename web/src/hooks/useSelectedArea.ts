import { useEffect, useState } from 'react'
import { api } from '../api/client'
import type { Area } from '../api/types'

const KEY = 'floodwatch.areaId'
const NO_AREAS: Area[] = []

function readSaved(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

/** Loads the seeded areas and remembers the user's last choice on this device. */
export function useSelectedArea() {
  const [areas, setAreas] = useState<Area[] | null>(null)
  const [areaId, setAreaIdState] = useState<string | null>(readSaved)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let current = true
    api.areas()
      .then((list) => {
        if (!current) return
        setAreas(list)
        setAreaIdState((current) => (current && list.some((a) => a.id === current) ? current : list[0]?.id ?? null))
      })
      .catch((e: Error) => { if (current) setError(e.message) })
    return () => { current = false }
  }, [])

  const setAreaId = (id: string) => {
    setAreaIdState(id)
    try {
      localStorage.setItem(KEY, id)
    } catch {
      /* private mode: just don't remember */
    }
  }

  return { areas: areas ?? NO_AREAS, areaId, setAreaId, error, loading: areas === null && error === null }
}
