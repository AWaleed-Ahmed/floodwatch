import { useTranslation } from 'react-i18next'
import type { PointerEvent } from 'react'
import type { Area } from '../api/types'
import { areaLabel } from '../api/areaLabel'

const swat = 'M518 -12 C493 27 469 30 448 68 S383 95 383 123 S417 148 385 171 S321 169 306 201 S309 233 278 253 S238 270 244 304 S216 332 205 346 S211 365 229 371'
const kabul = 'M-20 326 C13 328 26 311 52 315 S84 347 111 341 S138 346 151 366 S198 392 229 371 S272 356 290 371 S307 401 332 397 S365 403 376 424 S414 434 439 451'
const markerPositions: Record<string, [number, number]> = { mingora: [385, 171], charsadda: [212, 340], nowshera: [332, 397] }
const markerCoordinates: Record<string, [number, number]> = {
  mingora: [34.7717, 72.3602],
  charsadda: [34.1482, 71.7406],
  nowshera: [34.0151, 71.9747],
}
const reaches = {
  mingora: 'M383 123 C383 151 417 148 385 171 S321 169 306 201',
  charsadda: 'M244 304 C250 338 216 332 205 346 S211 365 229 371',
  nowshera: 'M290 371 C308 384 307 401 332 397 S365 403 376 424',
}

export function RiverDiagram({ areas, areaId, select }: { areas: Area[]; areaId: string | null; select: (id: string) => void }) {
  const { t } = useTranslation()
  // The schematic pins only represent the original seed coordinates.
  const plottedAreas = areas.filter((area) => {
    if (!Object.hasOwn(markerCoordinates, area.id)) return false
    const [latitude, longitude] = markerCoordinates[area.id]
    return area.latitude === latitude && area.longitude === longitude
  })
  const selectedPin = plottedAreas.find((area) => area.id === areaId)?.id

  function moveLight(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse' || !matchMedia('(prefers-reduced-motion: no-preference)').matches) return
    const bounds = event.currentTarget.getBoundingClientRect()
    event.currentTarget.style.setProperty('--atlas-light-x', `${event.clientX - bounds.left}px`)
    event.currentTarget.style.setProperty('--atlas-light-y', `${event.clientY - bounds.top}px`)
  }

  return (
    <figure className="atlas-figure">
      <div className="atlas-chart-map" dir="ltr" onPointerMove={moveLight}>
        <div className="atlas-map-light" aria-hidden="true" />
        <svg viewBox="0 0 600 450" aria-hidden="true" focusable="false">
          <defs>
            <pattern id="atlas-survey-grid" width="30" height="30" patternUnits="userSpaceOnUse">
              <path d="M30 0H0V30" fill="none" stroke="currentColor" strokeWidth=".6" opacity=".18" />
            </pattern>
            <clipPath id="atlas-map-clip"><path d="M0 0H600V450H0z" /></clipPath>
          </defs>
          <rect width="600" height="450" fill="url(#atlas-survey-grid)" />
          <g clipPath="url(#atlas-map-clip)" fill="none" stroke="currentColor" strokeWidth=".7" opacity=".28">
            {Array.from({ length: 19 }, (_, i) => (
              <path key={i} transform={'translate(' + (i * 12 - 92) + ' ' + (i * 8 - 55) + ')'} d="M-95 270C-36 199 84 171 109 113S93 62 175 21 246 4 295-66" />
            ))}
            {Array.from({ length: 18 }, (_, i) => (
              <path key={i} transform={'translate(' + (i * 9 - 50) + ' ' + (i * 11 - 70) + ')'} d="M409 465C489 398 433 373 482 323S554 281 557 213 594 130 658 113" />
            ))}
          </g>
          <g clipPath="url(#atlas-map-clip)" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path className="atlas-map-bank" d={swat} />
            <path className="atlas-map-bank" d={kabul} />
            <path className="atlas-map-river" pathLength={1} d={swat} />
            <path className="atlas-map-river" pathLength={1} d={kabul} />
            {Object.entries(reaches).map(([id, reach]) => (
              <path className="atlas-map-reach" data-active={selectedPin === id} pathLength={1} d={reach} key={id} />
            ))}
          </g>
        </svg>
        <div className="atlas-map-north" aria-hidden="true"><span>↑</span> {t('atlas.north')}</div>
        {plottedAreas.map((area) => {
          const [x, y] = markerPositions[area.id]
          return (
            <button
              key={area.id}
              type="button"
              className={'atlas-map-point atlas-map-point-' + area.id}
              style={{ left: x / 6 + '%', top: y / 4.5 + '%' }}
              aria-pressed={area.id === areaId}
              onClick={() => select(area.id)}
            >
              <span aria-hidden="true" />
              <bdi>{areaLabel(area, t)}</bdi>
            </button>
          )
        })}
      </div>
      <figcaption><strong>{t('atlas.corridor')}</strong><span>{t('atlas.schematic')}</span></figcaption>
    </figure>
  )
}
