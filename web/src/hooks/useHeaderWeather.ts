import { useSyncExternalStore } from 'react'
import type { WeatherSummary } from '../lib/weather'

export interface HeaderWeather {
  areaId: string
  summary: WeatherSummary
}

let current: HeaderWeather | null = null
const listeners = new Set<() => void>()

export function setHeaderWeather(next: HeaderWeather | null) {
  if (
    current?.areaId === next?.areaId &&
    current?.summary.temperatureC === next?.summary.temperatureC &&
    current?.summary.conditionKey === next?.summary.conditionKey
  ) {
    return
  }
  current = next
  listeners.forEach((listener) => listener())
}

export function useHeaderWeather(areaId: string | null): WeatherSummary | null {
  const value = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
    () => current,
  )
  return value && areaId && value.areaId === areaId ? value.summary : null
}
