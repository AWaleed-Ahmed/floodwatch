import { describe, expect, it } from 'vitest'
import type { ForecastSeries } from '../api/types'
import { currentHourWeather, dayWeather, osmTileCoords, weatherCondition } from './weather'

const SERIES: ForecastSeries = {
  areaId: 'i-9',
  source: 'Open-Meteo Forecast API',
  unit: 'mm',
  fetchedAt: '2026-12-01T18:08:00Z',
  status: 'LIVE',
  points: [
    { time: '2026-12-01T17:00:00Z', value: 0.4, probability: 35, temperatureC: 24.2, weatherCode: 61 },
    { time: '2026-12-01T18:00:00Z', value: 0.0, probability: 10, temperatureC: 22.0, weatherCode: 0 },
    { time: '2026-12-02T07:00:00Z', value: 0.0, probability: 5, temperatureC: 21.4, weatherCode: 2 },
    { time: '2026-12-04T07:00:00Z', value: 2.9, probability: 70, temperatureC: 18.6, weatherCode: 63 },
  ],
}

describe('weather helpers', () => {
  it('maps WMO weather codes to condition keys and icons', () => {
    expect(weatherCondition(0)).toEqual({ conditionKey: 'clear', icon: 'sun' })
    expect(weatherCondition(2)).toEqual({ conditionKey: 'partlyCloudy', icon: 'partly-cloudy' })
    expect(weatherCondition(3)).toEqual({ conditionKey: 'cloudy', icon: 'cloud' })
    expect(weatherCondition(61)).toEqual({ conditionKey: 'lightRain', icon: 'light-rain' })
    expect(weatherCondition(63)).toEqual({ conditionKey: 'rain', icon: 'rain' })
    expect(weatherCondition(95)).toEqual({ conditionKey: 'storm', icon: 'storm' })
  })

  it('falls back to rainfall intensity when weatherCode is missing', () => {
    expect(weatherCondition(null, 12)).toEqual({ conditionKey: 'rain', icon: 'rain' })
    expect(weatherCondition(null, 2.5)).toEqual({ conditionKey: 'lightRain', icon: 'light-rain' })
    expect(weatherCondition(null, 0)).toEqual({ conditionKey: 'cloudy', icon: 'cloud' })
    expect(weatherCondition(null, null)).toEqual({ conditionKey: 'unavailable', icon: 'cloud' })
  })

  it('selects the hourly point closest to the current time', () => {
    const summary = currentHourWeather(SERIES, new Date('2026-12-01T17:15:00Z'))
    expect(summary.temperatureC).toBe(24.2)
    expect(summary.conditionKey).toBe('lightRain')
    expect(summary.icon).toBe('light-rain')
  })

  it('summarises a Pakistan calendar day and falls back cleanly when points are absent', () => {
    expect(dayWeather(SERIES, '2026-12-04', 2.9)).toMatchObject({
      temperatureC: 19,
      conditionKey: 'rain',
      icon: 'rain',
    })
    expect(dayWeather(null, '2026-12-01', 0, true)).toMatchObject({
      temperatureC: null,
      conditionKey: 'cloudy',
      icon: 'sun',
    })
  })

  it('computes OpenStreetMap tile coordinates for a sector centre', () => {
    const coords = osmTileCoords(33.6575, 73.0556, 13)
    expect(coords.zoom).toBe(13)
    expect(coords.tileX).toBe(5758)
    expect(coords.tileY).toBe(3281)
    expect(coords.offsetX).toBeGreaterThan(0)
    expect(coords.offsetX).toBeLessThan(1)
  })
})
