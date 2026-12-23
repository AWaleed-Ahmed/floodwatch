import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../api/client'
import { useAuth } from '../api/session'
import type { Incident } from '../api/types'
import { mergeNewer } from '../lib/incidentProgress'

const pollInterval = 15_000

/**
 * The signed-in responder's team cases, kept fresh on every page so the header can show a new case at once.
 * Other roles make no requests.
 */
export function useTeamCases() {
  const { session } = useAuth()
  const token = session?.role === 'RESPONDER' ? session.token : null
  const [store, setStore] = useState<{ token: string | null; cases: Incident[] | null; fresh: string[]; failed: boolean }>(
    { token: null, cases: null, fresh: [], failed: false },
  )
  const [attempt, setAttempt] = useState(0)
  const seen = useRef<{ token: string | null; ids: Set<string> | null }>({ token: null, ids: null })

  useEffect(() => {
    if (!token) return
    let current = true
    let timer: ReturnType<typeof setTimeout> | undefined
    async function poll() {
      try {
        const loaded = await api.myTeamIncidents()
        if (!current) return
        if (seen.current.token !== token) seen.current = { token, ids: null }
        const active = loaded.filter((item) => item.status === 'ASSIGNED').map((item) => item.id)
        const arrivals = seen.current.ids ? active.filter((id) => !seen.current.ids!.has(id)) : []
        seen.current.ids = new Set(active)
        setStore((previous) => {
          const same = previous.token === token
          return {
            token,
            cases: mergeNewer(same ? previous.cases : null, loaded),
            fresh: [...arrivals, ...(same ? previous.fresh : [])].filter((id) => active.includes(id)),
            failed: false,
          }
        })
      } catch {
        if (current) setStore((previous) => ({
          token,
          cases: previous.token === token ? previous.cases : null,
          fresh: previous.token === token ? previous.fresh : [],
          failed: true,
        }))
      } finally {
        if (current) timer = setTimeout(() => void poll(), pollInterval)
      }
    }
    void poll()
    return () => { current = false; clearTimeout(timer) }
  }, [token, attempt])

  const refresh = useCallback(() => setAttempt((value) => value + 1), [])
  const dismissFresh = useCallback(() => setStore((previous) => ({ ...previous, fresh: [] })), [])
  const replace = useCallback((next: Incident) => setStore((previous) => ({
    ...previous,
    cases: previous.cases?.map((item) => item.id === next.id ? next : item) ?? null,
  })), [])

  const mine = token !== null && store.token === token
  const cases = mine ? store.cases : null
  return {
    cases,
    fresh: mine ? store.fresh : [],
    failed: mine && store.failed,
    activeCount: cases?.filter((item) => item.status === 'ASSIGNED').length ?? 0,
    refresh,
    dismissFresh,
    replace,
  }
}

export type TeamCases = ReturnType<typeof useTeamCases>
