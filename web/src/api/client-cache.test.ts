// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { api, readCached } from './client'

afterEach(() => vi.unstubAllGlobals())

const json = (value: unknown) => new Response(JSON.stringify(value), {
  headers: { 'Content-Type': 'application/json' },
})

it('still caches stable reference data without redundant requests', async () => {
  const data = [{ id: 'e-11' }]
  const fetcher = vi.fn().mockResolvedValueOnce(json(data))
  vi.stubGlobal('fetch', fetcher)
  expect(await api.areas()).toEqual(data)
  expect(await api.areas()).toEqual(data)
  expect(fetcher).toHaveBeenCalledTimes(1)
  expect(readCached('/areas')?.d).toEqual(data)
})

it('never presents old browser-cached forecasts as a network result', async () => {
  for (const path of ['/dashboard', '/risk', '/risk/week']) {
    localStorage.setItem('fw.api:' + path + '?areaId=e-11', JSON.stringify({
      t: Date.now(), d: { dataStatus: 'LIVE' },
    }))
  }
  const fetcher = vi.fn().mockRejectedValue(new Error('offline'))
  vi.stubGlobal('fetch', fetcher)
  await expect(api.dashboard('e-11')).rejects.toThrow('offline')
  await expect(api.risk('e-11')).rejects.toThrow('offline')
  await expect(api.riskWeek('e-11')).rejects.toThrow('offline')
  expect(fetcher).toHaveBeenCalledTimes(3)
})

it('does not persist shelter coordinates or stale shelter status', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(json([{ status: 'OPEN' }]))
    .mockResolvedValueOnce(json([{ status: 'CLOSED' }])))
  const point = { lat: 33.696, lon: 72.973 }
  const path = '/shelters?lat=33.696&lon=72.973'
  expect(await api.shelters(undefined, point)).toEqual([{ status: 'OPEN' }])
  expect(await api.shelters(undefined, point)).toEqual([{ status: 'CLOSED' }])
  expect(localStorage.getItem('fw.api:' + path)).toBeNull()
})

it('clears retired cache keys on upgrade without removing unrelated storage', async () => {
  localStorage.setItem('fw.api:/shelters?lat=33.696&lon=72.973', 'old location')
  localStorage.setItem('fw.api:/risk?areaId=e-11', 'old forecast')
  localStorage.setItem('fw.api:/areas', 'reference data')
  localStorage.setItem('unrelated', 'keep')
  vi.resetModules()
  await import('./client')
  expect(localStorage.getItem('fw.api:/shelters?lat=33.696&lon=72.973')).toBeNull()
  expect(localStorage.getItem('fw.api:/risk?areaId=e-11')).toBeNull()
  expect(localStorage.getItem('fw.api:/areas')).toBe('reference data')
  expect(localStorage.getItem('unrelated')).toBe('keep')
  localStorage.removeItem('unrelated')
})
