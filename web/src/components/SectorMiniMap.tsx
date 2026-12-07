import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Area } from '../api/types'
import { areaLabel, areaPlaceLabel } from '../api/areaLabel'
import { osmTileCoords } from '../lib/weather'

const TILE_TEMPLATE = import.meta.env.VITE_OSM_TILE_URL ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'

function tileUrl(z: number, x: number, y: number) {
  return TILE_TEMPLATE.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y))
}

/**
 * Lightweight preview map centered on the sector's coordinates using OpenStreetMap tiles,
 * with a clean vector fallback if tiles cannot load offline or in tests.
 */
export function SectorMiniMap({ area }: { area: Area }) {
  const { t } = useTranslation()
  const [failed, setFailed] = useState(false)
  const { zoom, tileX, tileY, offsetX, offsetY } = osmTileCoords(area.latitude, area.longitude, 13)
  const label = areaLabel(area, t)

  const gridStyle = {
    left: `calc(50% - ${(1 + offsetX) * 256}px)`,
    top: `calc(50% - ${(1 + offsetY) * 256}px)`,
  }

  return (
    <div className="fw-mini-map" aria-label={areaPlaceLabel(area, t)}>
      {!failed ? (
        <div className="fw-mini-map-tiles" style={gridStyle} aria-hidden="true">
          {[-1, 0, 1].map((dy) =>
            [-1, 0, 1].map((dx) => (
              <img
                key={`${dx},${dy}`}
                src={tileUrl(zoom, tileX + dx, tileY + dy)}
                alt=""
                width={256}
                height={256}
                loading="lazy"
                decoding="async"
                onError={() => setFailed(true)}
              />
            )),
          )}
        </div>
      ) : (
        <svg className="fw-mini-map-fallback" viewBox="0 0 220 160" aria-hidden="true">
          <rect width="220" height="160" fill="#f1f4f7" />
          <path d="M0 36h220M0 78h220M0 120h220M44 0v160M110 0v160M172 0v160" stroke="#ffffff" strokeWidth="5" />
          <path d="M0 24 220 132" stroke="#e2e8f0" strokeWidth="6" />
          <path d="M18 156 Q92 92 204 20" fill="none" stroke="#a9d0cb" strokeWidth="7" strokeLinecap="round" />
        </svg>
      )}
      <div className="fw-mini-map-pin" aria-hidden="true">
        <svg viewBox="0 0 28 36" width="28" height="36">
          <path
            d="M14 2C7.4 2 2 7.4 2 14c0 8.8 12 20 12 20s12-11.2 12-20C26 7.4 20.6 2 14 2Z"
            fill="#0f766e"
            stroke="#ffffff"
            strokeWidth="2"
          />
          <circle cx="14" cy="14" r="4.5" fill="#ffffff" />
        </svg>
      </div>
      <span className="fw-mini-map-label">{label}</span>
      <span className="fw-mini-map-attr">© OpenStreetMap</span>
    </div>
  )
}
