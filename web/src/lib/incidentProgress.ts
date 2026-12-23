import type { Incident, ResponseProgress } from '../api/types'

/** What the assigned team last reported, or null. A reassignment or resolution clears it. */
export function incidentProgress(incident: Pick<Incident, 'status' | 'history'>): ResponseProgress | null {
  if (incident.status !== 'ASSIGNED') return null
  return incident.history.at(-1)?.progress ?? null
}

/**
 * The freshly loaded list, except that an incident changed here while the list was loading keeps its newer copy.
 */
export function mergeNewer(current: Incident[] | null, loaded: Incident[]): Incident[] {
  if (!current) return loaded
  const known = new Map(current.map((item) => [item.id, item]))
  return loaded.map((item) => {
    const mine = known.get(item.id)
    return mine && mine.version > item.version ? mine : item
  })
}
