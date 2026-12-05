import type { WeatherIconKind } from '../lib/weather'

/**
 * Colorful weather icons matching the dashboard weather strip and hero conditions panel.
 */
export function WeatherIcon({ kind, size = 24, className = '' }: {
  kind: WeatherIconKind
  size?: number
  className?: string
}) {
  if (kind === 'sun') {
    return (
      <svg viewBox="0 0 28 28" width={size} height={size} className={className} aria-hidden="true">
        <circle cx="14" cy="14" r="6" fill="#f59e0b" />
        <g stroke="#f59e0b" strokeWidth="2" strokeLinecap="round">
          <path d="M14 2.5v3M14 22.5v3M2.5 14h3M22.5 14h3M5.9 5.9l2.1 2.1M20 20l2.1 2.1M22.1 5.9 20 8M8 20l-2.1 2.1" />
        </g>
      </svg>
    )
  }

  if (kind === 'partly-cloudy') {
    return (
      <svg viewBox="0 0 28 28" width={size} height={size} className={className} aria-hidden="true">
        <circle cx="10.5" cy="10.5" r="4.5" fill="#f59e0b" />
        <path d="M10.5 3.5v1.8M5.5 5.5l1.3 1.3M3.5 10.5h1.8M15.5 5.5l-1.3 1.3" stroke="#f59e0b" strokeWidth="1.6" strokeLinecap="round" />
        <path
          d="M11 21h10a4 4 0 0 0 .4-7.98A5.5 5.5 0 0 0 10.7 12a4.5 4.5 0 0 0 .3 9Z"
          fill="#94a3b8"
        />
      </svg>
    )
  }

  if (kind === 'light-rain' || kind === 'rain') {
    return (
      <svg viewBox="0 0 28 28" width={size} height={size} className={className} aria-hidden="true">
        <path
          d="M8.5 17.5h11.8a3.8 3.8 0 0 0 .4-7.58A5.4 5.4 0 0 0 10.2 8.7a4.4 4.4 0 0 0-1.7 8.8Z"
          fill="#94a3b8"
        />
        <g fill="#0f766e">
          <circle cx="10.5" cy="21" r="1.25" />
          <circle cx="14.5" cy="23.2" r="1.25" />
          <circle cx="18.5" cy="21" r="1.25" />
          {kind === 'rain' && <circle cx="14.5" cy="19.5" r="1.15" />}
        </g>
      </svg>
    )
  }

  if (kind === 'storm') {
    return (
      <svg viewBox="0 0 28 28" width={size} height={size} className={className} aria-hidden="true">
        <path
          d="M8.5 17h11.8a3.8 3.8 0 0 0 .4-7.58A5.4 5.4 0 0 0 10.2 8.2 4.4 4.4 0 0 0 8.5 17Z"
          fill="#475569"
        />
        <path d="m14.8 16.5-2.6 4.5h2.7l-1.1 4.2 3.8-5.5h-2.6l1.2-3.2Z" fill="#f59e0b" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 28 28" width={size} height={size} className={className} aria-hidden="true">
      <path
        d="M8.5 19.5h11.8a4 4 0 0 0 .4-7.98A5.6 5.6 0 0 0 9.9 10.2a4.6 4.6 0 0 0-1.4 9.3Z"
        fill="#94a3b8"
      />
    </svg>
  )
}

export function RiskWarningTriangle({ level, size = 22 }: { level: 'MEDIUM' | 'HIGH'; size?: number }) {
  const fill = level === 'HIGH' ? '#b91c1c' : '#b45309'
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path
        d="M10.4 3.6a1.85 1.85 0 0 1 3.2 0l8.1 14a1.85 1.85 0 0 1-1.6 2.78H3.9a1.85 1.85 0 0 1-1.6-2.78l8.1-14Z"
        fill={fill}
      />
      <path d="M12 8.8v5.2" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="12" cy="16.8" r="1.2" fill="#fff" />
    </svg>
  )
}
