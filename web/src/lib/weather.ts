import type { ForecastPoint, ForecastSeries } from '../api/types'

const ZONE = 'Asia/Karachi'
const CALENDAR = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export type WeatherIconKind = 'sun' | 'partly-cloudy' | 'cloud' | 'light-rain' | 'rain' | 'storm'

export type WeatherConditionKey =
  | 'clear'
  | 'partlyCloudy'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'lightRain'
  | 'rain'
  | 'heavyRain'
  | 'snow'
  | 'storm'
  | 'unavailable'

export interface WeatherSummary {
  temperatureC: number | null
  weatherCode: number | null
  conditionKey: WeatherConditionKey
  icon: WeatherIconKind
}

export function pktDayKey(time: string | Date): string {
  return CALENDAR.format(new Date(time))
}

/**
 * Maps a WMO weather code (or fallback rainfall total) to a plain-language condition key and icon.
 * See Open-Meteo WMO Weather interpretation codes (0–99).
 */
export function weatherCondition(
  code: number | null | undefined,
  rainMm?: number | null,
): { conditionKey: WeatherConditionKey; icon: WeatherIconKind } {
  if (code !== null && code !== undefined) {
    if (code === 0) return { conditionKey: 'clear', icon: 'sun' }
    if (code === 1 || code === 2) return { conditionKey: 'partlyCloudy', icon: 'partly-cloudy' }
    if (code === 3) return { conditionKey: 'cloudy', icon: 'cloud' }
    if (code === 45 || code === 48) return { conditionKey: 'fog', icon: 'cloud' }
    if (code >= 51 && code <= 57) return { conditionKey: 'drizzle', icon: 'light-rain' }
    if (code === 61 || code === 80) return { conditionKey: 'lightRain', icon: 'light-rain' }
    if (code === 63 || code === 81) return { conditionKey: 'rain', icon: 'rain' }
    if (code === 65 || code === 82) return { conditionKey: 'heavyRain', icon: 'rain' }
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { conditionKey: 'snow', icon: 'cloud' }
    if (code >= 95) return { conditionKey: 'storm', icon: 'storm' }
  }
  if (rainMm !== null && rainMm !== undefined) {
    if (rainMm >= 10) return { conditionKey: 'rain', icon: 'rain' }
    if (rainMm > 0.1) return { conditionKey: 'lightRain', icon: 'light-rain' }
    return { conditionKey: 'cloudy', icon: 'cloud' }
  }
  return { conditionKey: 'unavailable', icon: 'cloud' }
}

/** Picks the hourly forecast point closest to `now` for live header & hero conditions. */
export function currentHourWeather(series: ForecastSeries | null, now = new Date()): WeatherSummary {
  const points = series?.points ?? []
  if (!points.length) {
    return { temperatureC: null, weatherCode: null, conditionKey: 'unavailable', icon: 'cloud' }
  }
  const targetMs = now.getTime()
  let closest: ForecastPoint = points[0]
  let minDiff = Math.abs(Date.parse(points[0].time) - targetMs)
  for (const point of points) {
    const diff = Math.abs(Date.parse(point.time) - targetMs)
    if (diff < minDiff) {
      closest = point
      minDiff = diff
    }
  }
  const { conditionKey, icon } = weatherCondition(closest.weatherCode, closest.value)
  return {
    temperatureC: closest.temperatureC ?? null,
    weatherCode: closest.weatherCode ?? null,
    conditionKey,
    icon,
  }
}

/** Summarises a specific Pakistan calendar date from hourly points (midday/peak weather & temperature). */
export function dayWeather(
  series: ForecastSeries | null,
  date: string,
  rainMm: number | null,
  isToday = false,
): WeatherSummary {
  const points = (series?.points ?? []).filter((point) => pktDayKey(point.time) === date)
  if (!points.length) {
    const fallback = weatherCondition(null, rainMm)
    const icon = isToday && (rainMm === null || rainMm < 0.5) ? 'sun' : fallback.icon
    return { temperatureC: null, weatherCode: null, conditionKey: fallback.conditionKey, icon }
  }

  // Prefer the point with the highest weather code (e.g. rain/storm over clear) or midday point
  const temps = points.map((p) => p.temperatureC).filter((v): v is number => v !== null && v !== undefined)
  const temp = temps.length ? Math.round(Math.max(...temps)) : null

  const wetPoint = points.reduce<ForecastPoint | null>(
    (best, p) => (!best || (p.weatherCode ?? -1) > (best.weatherCode ?? -1) ? p : best),
    null,
  )
  const midday = points[Math.floor(points.length / 2)]
  const chosen = wetPoint && (wetPoint.weatherCode ?? 0) >= 51 ? wetPoint : midday
  const { conditionKey, icon } = weatherCondition(chosen.weatherCode, rainMm)
  return {
    temperatureC: temp,
    weatherCode: chosen.weatherCode ?? null,
    conditionKey,
    icon,
  }
}

/** Converts (lat, lon) into slippy-map tile indices and fractional offset for a 2x2 or 3x3 preview. */
export function osmTileCoords(lat: number, lon: number, zoom = 13) {
  const scale = 2 ** zoom
  const xFloat = ((lon + 180) / 360) * scale
  const latRad = (lat * Math.PI) / 180
  const yFloat = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * scale
  const tileX = Math.floor(xFloat)
  const tileY = Math.floor(yFloat)
  return {
    zoom,
    tileX,
    tileY,
    offsetX: xFloat - tileX,
    offsetY: yFloat - tileY,
  }
}
