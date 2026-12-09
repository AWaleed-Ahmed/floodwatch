import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { areaHasVerifiedRiverFlow, areaPlaceLabel } from '../api/areaLabel'
import { api } from '../api/client'
import type { Area, RiskAssessment, RiskLevel } from '../api/types'
import { AreaSusceptibilityContext } from '../components/AreaSusceptibilityContext'
import { AtlasArrow } from '../components/AtlasUtility'
import { Banner } from '../components/Banner'
import { RiskWarningTriangle } from '../components/WeatherIcon'
import { useSelectedArea } from '../hooks/useSelectedArea'
import { slowNetwork } from '../lib/network'
import { pktDayKey } from '../lib/weather'

type Result<T> = { state: 'loading' } | { state: 'error' } | { state: 'ready'; data: T }

const RISK_ORDER: Record<RiskLevel, number> = { LOW: 0, MEDIUM: 1, HIGH: 2 }
const RISK_TIERS: Array<RiskLevel | 'unknown'> = ['LOW', 'MEDIUM', 'HIGH', 'unknown']

function useResult<T>(load: () => Promise<T>, key: string): [Result<T>, () => void] {
  const [result, setResult] = useState<{ key: string; value: Result<T> }>({ key, value: { state: 'loading' } })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    load()
      .then((data) => current && setResult({ key, value: { state: 'ready', data } }))
      .catch(() => current && setResult({ key, value: { state: 'error' } }))
    return () => {
      current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt])

  return [result.key === key ? result.value : { state: 'loading' }, () => setAttempt((value) => value + 1)]
}

function HeroRiskIcon({ level }: { level: RiskLevel | 'unknown' }) {
  if (level === 'LOW') {
    return (
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
        <circle cx="10" cy="10" r="8.5" fill="#ffffff" fillOpacity=".24" />
        <path d="m6.5 10.3 2.2 2.2 4.8-4.8" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }
  if (level === 'MEDIUM' || level === 'HIGH') {
    return (
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
        <path d="M9 3.5a1.15 1.15 0 0 1 2 0l6.2 10.8a1.15 1.15 0 0 1-1 1.7H3.8a1.15 1.15 0 0 1-1-1.7L9 3.5Z" fill="#ffffff" fillOpacity=".25" />
        <path d="M10 7.2v3.6" stroke="#ffffff" strokeWidth="1.9" strokeLinecap="round" />
        <circle cx="10" cy="13.2" r=".95" fill="#ffffff" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
      <circle cx="10" cy="10" r="8" fill="#ffffff" fillOpacity=".22" />
      <circle cx="10" cy="10" r="2.2" fill="#ffffff" />
    </svg>
  )
}

function arcWedgePath(cx: number, cy: number, rIn: number, rOut: number, startDeg: number, endDeg: number): string {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const pt = (r: number, deg: number) => ({
    x: +(cx + r * Math.cos(toRad(deg))).toFixed(2),
    y: +(cy - r * Math.sin(toRad(deg))).toFixed(2),
  })
  const oStart = pt(rOut, startDeg)
  const oEnd = pt(rOut, endDeg)
  const iEnd = pt(rIn, endDeg)
  const iStart = pt(rIn, startDeg)
  const largeArc = Math.abs(startDeg - endDeg) > 180 ? 1 : 0
  return [
    `M ${oStart.x} ${oStart.y}`,
    `A ${rOut} ${rOut} 0 ${largeArc} 1 ${oEnd.x} ${oEnd.y}`,
    `L ${iEnd.x} ${iEnd.y}`,
    `A ${rIn} ${rIn} 0 ${largeArc} 0 ${iStart.x} ${iStart.y}`,
    'Z',
  ].join(' ')
}

function RiskGaugeMeter({
  level,
  lowLabel,
  mediumLabel,
  highLabel,
}: {
  level: RiskLevel | 'unknown'
  lowLabel: string
  mediumLabel: string
  highLabel: string
}) {
  const angleDeg = level === 'LOW' ? -61 : level === 'MEDIUM' ? 0 : level === 'HIGH' ? 61 : -85
  const pinColor =
    level === 'HIGH' ? '#dc2626' : level === 'MEDIUM' ? '#d97706' : level === 'LOW' ? '#0f766e' : '#94a3b8'

  const lowPath = arcWedgePath(120, 114, 56, 92, 176, 126)
  const medPath = arcWedgePath(120, 114, 56, 92, 114, 66)
  const highPath = arcWedgePath(120, 114, 56, 92, 54, 4)

  return (
    <svg viewBox="0 0 240 138" className="fw-instrument-svg fw-meter-svg" aria-hidden="true" focusable={false}>
      {/* Chunky rounded-corner risk wedges (FloodWatch colors) */}
      <g opacity={level === 'LOW' ? 1 : 0.36}>
        <path d={lowPath} fill="#0f766e" stroke="#0f766e" strokeWidth={8} strokeLinejoin="round" />
      </g>
      <g opacity={level === 'MEDIUM' ? 1 : 0.36}>
        <path d={medPath} fill="#d97706" stroke="#d97706" strokeWidth={8} strokeLinejoin="round" />
      </g>
      <g opacity={level === 'HIGH' ? 1 : 0.36}>
        <path d={highPath} fill="#dc2626" stroke="#dc2626" strokeWidth={8} strokeLinejoin="round" />
      </g>

      {/* Tangentially aligned labels inside each wedge */}
      <text
        x="55.3"
        y="78.1"
        transform="rotate(-61 55.3 78.1)"
        textAnchor="middle"
        dominantBaseline="central"
        className="fw-svg-wedge-label"
      >
        {lowLabel}
      </text>
      <text
        x="120"
        y="40"
        textAnchor="middle"
        dominantBaseline="central"
        className="fw-svg-wedge-label"
      >
        {mediumLabel}
      </text>
      <text
        x="184.7"
        y="78.1"
        transform="rotate(61 184.7 78.1)"
        textAnchor="middle"
        dominantBaseline="central"
        className="fw-svg-wedge-label"
      >
        {highLabel}
      </text>

      {/* Water-drop pointer pin */}
      <g
        className="fw-meter-needle"
        style={{ transform: `rotate(${angleDeg}deg)` }}
        opacity={level === 'unknown' ? 0.55 : 1}
      >
        <path
          d="M 120 74 C 127 87 134 96 134 108 A 14 14 0 1 1 106 108 C 106 96 113 87 120 74 Z"
          fill={pinColor}
        />
        <path
          d="M 113 107 A 7.5 7.5 0 0 1 117 98"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.75"
        />
        <circle cx="120" cy="110" r="2.5" fill="#ffffff" opacity="0.9" />
      </g>
    </svg>
  )
}

function testTubePath(x: number, yTop: number, width: number, height: number): string {
  const r = width / 2
  const straightBottom = yTop + height - r
  return `M ${x} ${yTop} L ${x + width} ${yTop} L ${x + width} ${straightBottom} A ${r} ${r} 0 0 1 ${x} ${straightBottom} Z`
}

function RainfallTestTube({
  rainMm,
  thresholdLabel,
}: {
  rainMm: number | null
  thresholdLabel: string
}) {
  const uid = useId()
  const maxMm = rainMm != null && rainMm > 90 ? Math.ceil(rainMm / 25) * 25 : 100
  const tubeX = 64
  const tubeTop = 22
  const tubeWidth = 42
  const tubeHeight = 112
  const tubeBottom = tubeTop + tubeHeight // 134
  const tubeCenterX = tubeX + tubeWidth / 2 // 85
  const tubeRight = tubeX + tubeWidth // 106

  const fillPx =
    rainMm == null || rainMm <= 0 ? 0 : Math.max(10, Math.min(tubeHeight - 2, (rainMm / maxMm) * tubeHeight))
  const liquidTop = tubeBottom - fillPx
  const thresholdY = tubeBottom - (50 / maxMm) * tubeHeight
  const tubeSilhouette = testTubePath(tubeX, tubeTop, tubeWidth, tubeHeight)

  const [liqTopColor, liqBotColor, surfaceColor] =
    rainMm == null
      ? ['#cbd5e1', '#94a3b8', '#e2e8f0']
      : rainMm > 50
        ? ['#fbbf24', '#d97706', '#fde68a']
        : rainMm > 20
          ? ['#2dd4bf', '#0f766e', '#99f6e4']
          : ['#5eead4', '#0d9488', '#ccfbf1']

  const ticks = [0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.7, 0.75, 0.8, 0.9]

  return (
    <svg viewBox="0 0 184 152" className="fw-instrument-svg fw-tube-svg" aria-hidden="true" focusable={false}>
      <defs>
        <clipPath id={`${uid}-clip`}>
          <path d={tubeSilhouette} />
        </clipPath>
        <linearGradient id={`${uid}-glass`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.72" />
          <stop offset="38%" stopColor="#e2e8f0" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0.46" />
        </linearGradient>
        <linearGradient id={`${uid}-rim`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="50%" stopColor="#f1f5f9" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </linearGradient>
        <linearGradient id={`${uid}-liq`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={liqTopColor} />
          <stop offset="100%" stopColor={liqBotColor} />
        </linearGradient>
      </defs>

      {/* Soft ground shadow */}
      <ellipse cx={tubeCenterX} cy="141" rx="18" ry="3" fill="#0f172a" opacity="0.08" />

      {/* Borosilicate glass cylinder */}
      <path d={tubeSilhouette} fill={`url(#${uid}-glass)`} />

      {/* Liquid column with curved meniscus and bubbles */}
      {fillPx > 0 && (
        <g clipPath={`url(#${uid}-clip)`}>
          <rect x={tubeX - 1} y={liquidTop} width={tubeWidth + 2} height={fillPx + 4} fill={`url(#${uid}-liq)`} opacity="0.9" />
          <ellipse cx={tubeCenterX} cy={liquidTop} rx={tubeWidth / 2} ry="3.2" fill={surfaceColor} />
          {fillPx >= 18 && (
            <>
              <circle cx={tubeCenterX - 7} cy={tubeBottom - 10} r="1.9" fill="#ffffff" opacity="0.35" />
              <circle cx={tubeCenterX + 6} cy={tubeBottom - 15} r="1.3" fill="#ffffff" opacity="0.32" />
              {fillPx >= 34 && (
                <circle cx={tubeCenterX - 2} cy={tubeBottom - 26} r="1.6" fill="#ffffff" opacity="0.3" />
              )}
            </>
          )}
        </g>
      )}

      {/* Graduated tick marks along right inner wall */}
      {ticks.map((frac) => {
        const y = tubeBottom - tubeHeight * frac
        const isMajor = frac === 0.25 || frac === 0.5 || frac === 0.75
        return (
          <line
            key={frac}
            x1={tubeRight - (isMajor ? 10 : 6)}
            y1={y}
            x2={tubeRight - 1}
            y2={y}
            stroke="#64748b"
            strokeWidth={isMajor ? 1.35 : 1}
            strokeOpacity={isMajor ? 0.68 : 0.4}
          />
        )
      })}

      {/* Specular glass highlight + outer stroke + beveled rim */}
      <rect x={tubeX + 6} y={tubeTop + 7} width="4.2" height={tubeHeight - 28} rx="2.1" fill="#ffffff" opacity="0.58" />
      <path d={tubeSilhouette} fill="none" stroke="#64748b" strokeWidth="1.8" strokeOpacity="0.65" />
      <rect x={tubeX - 6} y="15" width={tubeWidth + 12} height="7" rx="3.5" fill={`url(#${uid}-rim)`} stroke="#64748b" strokeWidth="1.5" strokeOpacity="0.7" />

      {/* Medium 50 mm warning threshold dashed line and pill badge */}
      <line
        x1="56"
        y1={thresholdY}
        x2="114"
        y2={thresholdY}
        stroke="#d97706"
        strokeWidth="1.75"
        strokeDasharray="3.5 3"
      />
      <rect x="118" y={thresholdY - 8.5} width="50" height="17" rx="8.5" fill="#fef3c7" stroke="#f59e0b" strokeWidth="0.9" strokeOpacity="0.55" />
      <text x="143" y={thresholdY + 3.2} textAnchor="middle" className="fw-svg-threshold fw-svg-threshold-med">
        {thresholdLabel}
      </text>

      {rainMm === null && (
        <text x={tubeCenterX} y="84" textAnchor="middle" className="fw-svg-empty-mark">—</text>
      )}
    </svg>
  )
}

function RiverComparisonTubes({
  discharge,
  baseline,
  ratio,
  ratioTone,
  typicalLabel,
  modeledLabel,
}: {
  discharge: number | null
  baseline: number | null
  ratio: number | null
  ratioTone: 'LOW' | 'MEDIUM' | 'HIGH' | 'unknown'
  typicalLabel: string
  modeledLabel: string
}) {
  const uid = useId()
  const tubeTop = 20
  const tubeWidth = 36
  const tubeHeight = 108
  const tubeBottom = tubeTop + tubeHeight // 128

  const typicalX = 40
  const typicalCenterX = typicalX + tubeWidth / 2 // 58
  const typicalRight = typicalX + tubeWidth // 76

  const modeledX = 100
  const modeledCenterX = modeledX + tubeWidth / 2 // 118
  const modeledRight = modeledX + tubeWidth // 136

  const effectiveRatio = ratio ?? (discharge != null && baseline != null && baseline > 0 ? discharge / baseline : null)
  const maxRatio = Math.max(2.5, effectiveRatio != null ? effectiveRatio * 1.15 : 2.5)
  const yForRatio = (r: number) => tubeBottom - Math.min(tubeHeight - 2, Math.max(0, (r / maxRatio) * tubeHeight))

  const typicalFillPx = baseline != null ? Math.max(10, tubeBottom - yForRatio(1)) : 0
  const modeledFillPx =
    effectiveRatio != null && effectiveRatio > 0
      ? Math.max(10, tubeBottom - yForRatio(effectiveRatio))
      : discharge != null && baseline == null
        ? tubeHeight * 0.4
        : 0

  const [modeledTopColor, modeledBotColor, modeledSurface] =
    ratioTone === 'HIGH'
      ? ['#f87171', '#dc2626', '#fecaca']
      : ratioTone === 'MEDIUM'
        ? ['#fbbf24', '#d97706', '#fde68a']
        : ratioTone === 'LOW'
          ? ['#2dd4bf', '#0f766e', '#99f6e4']
          : ['#cbd5e1', '#94a3b8', '#e2e8f0']

  const y1x = yForRatio(1.0)
  const y13x = yForRatio(1.3)
  const y20x = yForRatio(2.0)

  const typicalPath = testTubePath(typicalX, tubeTop, tubeWidth, tubeHeight)
  const modeledPath = testTubePath(modeledX, tubeTop, tubeWidth, tubeHeight)
  const ticks = [0.25, 0.5, 0.75]

  return (
    <svg viewBox="0 0 216 154" className="fw-instrument-svg fw-tubes-svg" aria-hidden="true" focusable={false}>
      <defs>
        <clipPath id={`${uid}-clip-typ`}>
          <path d={typicalPath} />
        </clipPath>
        <clipPath id={`${uid}-clip-mod`}>
          <path d={modeledPath} />
        </clipPath>
        <linearGradient id={`${uid}-glass`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.72" />
          <stop offset="38%" stopColor="#e2e8f0" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0.46" />
        </linearGradient>
        <linearGradient id={`${uid}-rim`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="50%" stopColor="#f1f5f9" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </linearGradient>
        <linearGradient id={`${uid}-typ-liq`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#64748b" />
        </linearGradient>
        <linearGradient id={`${uid}-mod-liq`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={modeledTopColor} />
          <stop offset="100%" stopColor={modeledBotColor} />
        </linearGradient>
      </defs>

      {/* Soft ground shadows */}
      <ellipse cx={typicalCenterX} cy="134" rx="15" ry="2.5" fill="#0f172a" opacity="0.08" />
      <ellipse cx={modeledCenterX} cy="134" rx="15" ry="2.5" fill="#0f172a" opacity="0.08" />

      {/* Left tube: Typical monsoon baseline */}
      <path d={typicalPath} fill={`url(#${uid}-glass)`} />
      {typicalFillPx > 0 && (
        <g clipPath={`url(#${uid}-clip-typ)`}>
          <rect x={typicalX - 1} y={tubeBottom - typicalFillPx} width={tubeWidth + 2} height={typicalFillPx + 4} fill={`url(#${uid}-typ-liq)`} opacity="0.62" />
          <ellipse cx={typicalCenterX} cy={tubeBottom - typicalFillPx} rx={tubeWidth / 2} ry="2.8" fill="#cbd5e1" />
        </g>
      )}
      {ticks.map((frac) => {
        const y = tubeBottom - tubeHeight * frac
        return (
          <line key={frac} x1={typicalRight - 7} y1={y} x2={typicalRight - 1} y2={y} stroke="#64748b" strokeWidth="1" strokeOpacity="0.45" />
        )
      })}
      <rect x={typicalX + 5} y={tubeTop + 7} width="3.8" height={tubeHeight - 26} rx="1.9" fill="#ffffff" opacity="0.56" />
      <path d={typicalPath} fill="none" stroke="#64748b" strokeWidth="1.75" strokeOpacity="0.65" />
      <rect x={typicalX - 5} y="14" width={tubeWidth + 10} height="6.5" rx="3.2" fill={`url(#${uid}-rim)`} stroke="#64748b" strokeWidth="1.45" strokeOpacity="0.7" />

      {/* Right tube: Modeled river flow */}
      <path d={modeledPath} fill={`url(#${uid}-glass)`} />
      {modeledFillPx > 0 && (
        <g clipPath={`url(#${uid}-clip-mod)`}>
          <rect x={modeledX - 1} y={tubeBottom - modeledFillPx} width={tubeWidth + 2} height={modeledFillPx + 4} fill={`url(#${uid}-mod-liq)`} opacity="0.9" />
          <ellipse cx={modeledCenterX} cy={tubeBottom - modeledFillPx} rx={tubeWidth / 2} ry="2.8" fill={modeledSurface} />
          {modeledFillPx >= 18 && (
            <>
              <circle cx={modeledCenterX - 6} cy={tubeBottom - 10} r="1.7" fill="#ffffff" opacity="0.35" />
              <circle cx={modeledCenterX + 5} cy={tubeBottom - 16} r="1.2" fill="#ffffff" opacity="0.32" />
              {modeledFillPx >= 34 && (
                <circle cx={modeledCenterX - 1} cy={tubeBottom - 26} r="1.5" fill="#ffffff" opacity="0.3" />
              )}
            </>
          )}
        </g>
      )}
      {ticks.map((frac) => {
        const y = tubeBottom - tubeHeight * frac
        return (
          <line key={frac} x1={modeledRight - 7} y1={y} x2={modeledRight - 1} y2={y} stroke="#64748b" strokeWidth="1" strokeOpacity="0.45" />
        )
      })}
      <rect x={modeledX + 5} y={tubeTop + 7} width="3.8" height={tubeHeight - 26} rx="1.9" fill="#ffffff" opacity="0.56" />
      <path d={modeledPath} fill="none" stroke="#64748b" strokeWidth="1.75" strokeOpacity="0.65" />
      <rect x={modeledX - 5} y="14" width={tubeWidth + 10} height="6.5" rx="3.2" fill={`url(#${uid}-rim)`} stroke="#64748b" strokeWidth="1.45" strokeOpacity="0.7" />

      {/* Shared horizontal threshold lines */}
      <line x1="34" y1={y1x} x2="148" y2={y1x} stroke="#64748b" strokeWidth="1.25" strokeDasharray="3 3" opacity="0.72" />
      <text x="154" y={y1x + 3.5} className="fw-svg-threshold fw-svg-threshold-norm">1×</text>

      <line x1="92" y1={y13x} x2="148" y2={y13x} stroke="#d97706" strokeWidth="1.6" strokeDasharray="3.5 3" />
      <text x="154" y={y13x + 3.5} className="fw-svg-threshold fw-svg-threshold-med">1.3×</text>

      <line x1="92" y1={y20x} x2="148" y2={y20x} stroke="#dc2626" strokeWidth="1.6" strokeDasharray="3.5 3" />
      <text x="154" y={y20x + 3.5} className="fw-svg-threshold fw-svg-threshold-high">2.0×</text>

      {/* Tube captions */}
      <text x={typicalCenterX} y="146" textAnchor="middle" className="fw-svg-tube-caption">{typicalLabel}</text>
      <text x={modeledCenterX} y="146" textAnchor="middle" className="fw-svg-tube-caption fw-svg-tube-caption-bold">{modeledLabel}</text>

      {discharge === null && (
        <text x={modeledCenterX} y="80" textAnchor="middle" className="fw-svg-empty-mark">—</text>
      )}
    </svg>
  )
}

function DayStripIcon({ level }: { level: RiskLevel | 'unknown' }) {
  if (level === 'MEDIUM' || level === 'HIGH') {
    return <RiskWarningTriangle level={level} size={28} />
  }
  if (level === 'LOW') {
    return (
      <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
        <circle cx="14" cy="14" r="11" fill="#e8f3f1" stroke="#a9d0cb" strokeWidth="1.5" />
        <path d="m9.5 14.2 3 3.1 6-6.2" fill="none" stroke="#0f766e" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
      <circle cx="14" cy="14" r="11" fill="#f1f4f7" stroke="#e2e8f0" strokeWidth="1.5" />
      <path d="M11.6 11.4a2.6 2.6 0 0 1 5 .8c0 1.6-2.5 2-2.5 3.4" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" />
      <circle cx="14" cy="19" r="1.1" fill="#64748b" />
    </svg>
  )
}

function GuidanceActionIcon({ kind }: { kind: 'bulletins' | 'alerts' | 'shelters' | 'safety' }) {
  if (kind === 'bulletins') {
    return (
      <svg viewBox="0 0 28 28" width="38" height="38" aria-hidden="true">
        <circle cx="14" cy="14" r="3.2" fill="#0f766e" />
        <path
          d="M9.1 18.9a6.9 6.9 0 0 1 0-9.8M18.9 9.1a6.9 6.9 0 0 1 0 9.8M5.8 22.2a11.6 11.6 0 0 1 0-16.4M22.2 5.8a11.6 11.6 0 0 1 0 16.4"
          fill="none"
          stroke="#0f766e"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    )
  }
  if (kind === 'alerts') {
    return <RiskWarningTriangle level="MEDIUM" size={38} />
  }
  if (kind === 'shelters') {
    return (
      <svg viewBox="0 0 28 28" width="38" height="38" aria-hidden="true">
        <path d="M4 13 14 4.8 24 13v10.2a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V13Z" fill="#0f766e" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 28 28" width="38" height="38" aria-hidden="true">
      <path d="M14 3.5 5.5 7.2v6.4c0 5.5 3.6 10.2 8.5 11.7 4.9-1.5 8.5-6.2 8.5-11.7V7.2L14 3.5Z" fill="#0f766e" />
      <path d="m10.5 14.3 2.4 2.4 4.8-5" fill="none" stroke="#ffffff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

const TIER_THRESHOLD_TAG: Partial<Record<RiskLevel | 'unknown', string>> = {
  HIGH: '> 2.0×',
  MEDIUM: '> 1.3× · > 50 mm',
  LOW: '< 1.3× · ≤ 50 mm',
}

function RiskHero({ area, riverFlowVerified, selectedLevel, peakLevel, peakSubLabel }: {
  area: Area
  riverFlowVerified: boolean
  selectedLevel: RiskLevel | 'unknown' | null
  peakLevel: RiskLevel | 'unknown' | null
  peakSubLabel: string | null
}) {
  const { t } = useTranslation()

  return (
    <section className="fw-dash-hero" aria-labelledby="risk-title">
      {!slowNetwork() && (
        <img
          src="/images/risk-hero-v2.jpg"
          srcSet="/images/risk-hero-v2-720.jpg 720w, /images/risk-hero-v2.jpg 1376w"
          sizes="(max-width: 48rem) 100vw, 1280px"
          width={1376}
          height={768}
          alt=""
          decoding="async"
          className="fw-dash-hero-img"
        />
      )}
      <div className="fw-dash-hero-scrim" aria-hidden="true" />
      <div className="fw-dash-hero-content">
        <div className="fw-dash-hero-left">
          {selectedLevel && (
            <span className="fw-hero-risk-pill" data-level={selectedLevel}>
              <HeroRiskIcon level={selectedLevel} />
              <span>{t('home.riskBadge', { level: t('risk.level.' + selectedLevel) })}</span>
            </span>
          )}
          <h1 id="risk-title" className="fw-dash-hero-title">{t('risk.title')}</h1>
          <div className="fw-dash-hero-location fw-risk-hero-meta">
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
              <path d="M10 18s6-5.6 6-10A6 6 0 0 0 4 8c0 4.4 6 10 6 10Z" fill="currentColor" />
              <circle cx="10" cy="8" r="2.2" fill="#0f172a" />
            </svg>
            <span>
              {areaPlaceLabel(area, t)} · {t('tech.stream')}:{' '}
              {riverFlowVerified ? (
                <>
                  <bdi>{t('atlas.rivers.' + area.riverName, { defaultValue: area.riverName })}</bdi>
                  {area.experimental && (
                    <small className="atlas-river-credit">
                      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer noopener">
                        © OpenStreetMap contributors
                      </a>
                    </small>
                  )}
                </>
              ) : (
                t('location.riverFlowUnverified')
              )}
            </span>
          </div>
        </div>

        {peakLevel && (
          <div className="fw-hero-conditions fw-risk-hero-summary">
            <span className="fw-hero-conditions-label">{t('risk.weekPeak')}</span>
            <strong className="fw-risk-hero-peak-value" data-level={peakLevel}>
              {t('risk.level.' + peakLevel)}
            </strong>
            {peakSubLabel && <span className="fw-risk-hero-peak-sub">{peakSubLabel}</span>}
          </div>
        )}
      </div>
    </section>
  )
}

function RiskContent({ area, riverFlowVerified, selectedDate, onSelectDate }: {
  area: Area
  riverFlowVerified: boolean
  selectedDate: string | null
  onSelectDate: (date: string) => void
}) {
  const { t, i18n } = useTranslation()
  const [week, retryWeek] = useResult(() => api.riskWeek(area.id), area.id)
  const locale = i18n.language === 'ur' ? 'ur-PK' : 'en-PK'
  const shortFmt = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', timeZone: 'UTC' })
  const longFmt = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
  const numberFmt = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const flowFmt = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
  const formatShort = (iso: string) => shortFmt.format(new Date(iso + 'T00:00:00Z'))
  const formatLong = (iso: string) => longFmt.format(new Date(iso + 'T00:00:00Z'))
  const today = pktDayKey(new Date())

  if (week.state === 'loading') {
    return (
      <>
        <RiskHero area={area} riverFlowVerified={riverFlowVerified} selectedLevel={null} peakLevel={null} peakSubLabel={null} />
        <div className="fw-dash-loading" role="status">
          <div className="fw-skeleton-card" aria-hidden="true" />
          <p>{t('common.loading')}</p>
        </div>
      </>
    )
  }

  if (week.state === 'error') {
    return (
      <>
        <RiskHero area={area} riverFlowVerified={riverFlowVerified} selectedLevel={null} peakLevel={null} peakSubLabel={null} />
        <Banner tone="error">
          {t('risk.loadFailed')}{' '}
          <button type="button" className="atlas-alert-link-button" onClick={retryWeek}>
            {t('risk.retry')}
          </button>
        </Banner>
      </>
    )
  }

  const days = week.data
  if (days.length === 0) {
    return (
      <>
        <RiskHero area={area} riverFlowVerified={riverFlowVerified} selectedLevel={null} peakLevel={null} peakSubLabel={null} />
        <Banner tone="warn">{t('risk.noForecast')}</Banner>
      </>
    )
  }

  const selected = days.find((day) => day.date === selectedDate) ?? days.find((day) => day.date === today) ?? days[0]
  const selectedLevel: RiskLevel | 'unknown' = selected.level ?? 'unknown'

  const assessedDays = days.filter((day): day is RiskAssessment & { level: RiskLevel } => day.level !== null)
  const peakDay = assessedDays.reduce<(RiskAssessment & { level: RiskLevel }) | null>(
    (best, day) => (!best || RISK_ORDER[day.level] > RISK_ORDER[best.level] ? day : best),
    null,
  )
  const peakLevel: RiskLevel | 'unknown' = peakDay?.level ?? 'unknown'
  const peakSubLabel =
    peakLevel === 'unknown'
      ? t('risk.noPeakData')
      : peakLevel === 'LOW'
        ? t('risk.allWeekLow')
        : peakDay!.date === today
          ? t('home.today')
          : formatShort(peakDay!.date)

  const hasToday = days.some((day) => day.date === today)
  const showBackToToday = selected.date !== today && hasToday

  const unknownReasonKey =
    !riverFlowVerified && selected.rainMm == null
      ? 'risk.missingRain'
      : selected.discharge == null
        ? 'risk.missingFlow'
        : 'risk.missingComparison'

  const rainTone: 'LOW' | 'MEDIUM' | 'unknown' =
    selected.rainMm == null ? 'unknown' : selected.rainMm > 50 ? 'MEDIUM' : 'LOW'
  const rainStatusKey =
    selected.rainMm == null
      ? 'risk.instruments.rainStatus.unknown'
      : selected.rainMm === 0
        ? 'risk.instruments.rainStatus.none'
        : selected.rainMm > 50
          ? 'risk.instruments.rainStatus.heavy'
          : selected.rainMm >= 20
            ? 'risk.instruments.rainStatus.moderate'
            : 'risk.instruments.rainStatus.low'

  const ratioTone: 'LOW' | 'MEDIUM' | 'HIGH' | 'unknown' =
    selected.ratio == null
      ? 'unknown'
      : selected.ratio > 2.0
        ? 'HIGH'
        : selected.ratio > 1.3
          ? 'MEDIUM'
          : 'LOW'
  const riverStatusKey =
    selected.ratio == null
      ? 'risk.instruments.riverStatus.unknown'
      : selected.ratio > 2.0
        ? 'risk.instruments.riverStatus.high'
        : selected.ratio > 1.3
          ? 'risk.instruments.riverStatus.above'
          : selected.ratio >= 0.8
            ? 'risk.instruments.riverStatus.normal'
            : 'risk.instruments.riverStatus.below'

  return (
    <>
      <RiskHero
        area={area}
        riverFlowVerified={riverFlowVerified}
        selectedLevel={selectedLevel}
        peakLevel={peakLevel}
        peakSubLabel={peakSubLabel}
      />

      <section aria-labelledby="risk-week-title" className="fw-week-section">
        <div className="fw-section-head">
          <h2 id="risk-week-title">
            <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
              <rect x="2.5" y="3.5" width="15" height="14" rx="2.5" fill="none" stroke="#0f766e" strokeWidth="1.7" />
              <path d="M6 2v3M14 2v3M2.5 8h15" stroke="#0f766e" strokeWidth="1.7" strokeLinecap="round" />
              <path d="M6 11.5h2M10 11.5h2M14 11.5h.5M6 14.5h2M10 14.5h2" stroke="#0f766e" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span>{t('risk.week')}</span>
          </h2>
          <div className="fw-risk-head-actions">
            {showBackToToday && (
              <button type="button" className="atlas-home-quiet-link" onClick={() => onSelectDate(today)}>
                {t('home.backToToday')}
              </button>
            )}
            <Link to={'/dashboard?' + new URLSearchParams({ area: area.id })} className="fw-section-link">
              <span>{t('risk.backToDashboard')}</span>
              <AtlasArrow />
            </Link>
          </div>
        </div>

        <ol aria-label={t('risk.week')} className="fw-week-grid">
          {days.map((day) => {
            const isToday = day.date === today
            const level: RiskLevel | 'unknown' = day.level ?? 'unknown'
            return (
              <li key={day.date}>
                <button
                  type="button"
                  className="fw-day-card fw-risk-day-card"
                  data-level={level}
                  data-today={isToday ? 'true' : undefined}
                  aria-pressed={selected.date === day.date}
                  aria-controls="risk-detail"
                  onClick={() => {
                    onSelectDate(day.date)
                    const detail = document.getElementById('risk-detail')
                    if (detail && detail.getBoundingClientRect().top < 0) {
                      detail.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    }
                  }}
                >
                  <div className="fw-day-top">
                    <time dateTime={day.date} className="fw-day-name">
                      {isToday ? t('home.today') : formatShort(day.date)}
                    </time>
                    <span className="fw-day-icon">
                      <DayStripIcon level={level} />
                    </span>
                  </div>
                  <span className="fw-day-level">{t('risk.level.' + level)}</span>
                  <span className="fw-day-rain fw-risk-day-metrics">
                    {riverFlowVerified ? (
                      <>
                        <span className="fw-risk-day-metric-label">{t('risk.discharge')}:</span>{' '}
                        <strong>{day.discharge != null ? <bdi dir="ltr">{flowFmt.format(day.discharge)} m³/s</bdi> : '—'}</strong>
                      </>
                    ) : (
                      <>
                        <span className="fw-risk-day-metric-label">{t('risk.rain')}:</span>{' '}
                        <strong>{day.rainMm != null ? <bdi dir="ltr">{numberFmt.format(day.rainMm)} mm</bdi> : '—'}</strong>
                      </>
                    )}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      </section>

      <section id="risk-detail" aria-labelledby="risk-day" className="fw-risk-detail-card" data-level={selectedLevel}>
        <header className="fw-risk-card-bar" aria-live="polite">
          <h2 id="risk-day">
            {selected.date === today ? t('home.today') + ' · ' : ''}
            <time dateTime={selected.date}>{formatLong(selected.date)}</time> · <bdi>PKT</bdi>
          </h2>
        </header>

        {selectedLevel === 'unknown' && (
          <p className="fw-trend-notice" data-tone="info">{t(unknownReasonKey)}</p>
        )}
        {selected.dataStatus === 'SAMPLE' && (
          <p className="fw-trend-notice">{t('risk.sampleHelp')}</p>
        )}
        {!riverFlowVerified && (
          <p className="fw-trend-notice" data-tone="info">{t('risk.rainOnlyNote')}</p>
        )}

        <div className="fw-instruments-grid" data-cols={riverFlowVerified ? '3' : '2'}>
          <article className="fw-instrument-card fw-instrument-meter">
            <div className="fw-instrument-head">
              <h3>{t('risk.instruments.riskMeter')}</h3>
              <span className="fw-risk-pill" data-level={selectedLevel}>
                {t('risk.level.' + selectedLevel)}
              </span>
            </div>

            <div className="fw-instrument-stage">
              <RiskGaugeMeter
                level={selectedLevel}
                lowLabel={t('risk.level.LOW')}
                mediumLabel={t('risk.level.MEDIUM')}
                highLabel={t('risk.level.HIGH')}
              />
            </div>

            <p className="fw-instrument-note">{t('risk.instruments.levelNote.' + selectedLevel)}</p>
            {selectedLevel !== 'unknown' && selected.reason && (
              <div className="fw-instrument-reason-wrap">
                <span className="fw-instrument-reason-label">{t('risk.whyThisLevel')}</span>
                <p dir="ltr" lang="en" className="fw-instrument-reason">{selected.reason}</p>
              </div>
            )}
          </article>

          <article className="fw-instrument-card">
            <div className="fw-instrument-head">
              <h3>{t('risk.rain')}</h3>
              <span className="fw-driver-status" data-tone={rainTone}>
                {t(rainStatusKey)}
              </span>
            </div>

            <div className="fw-instrument-stage">
              <RainfallTestTube rainMm={selected.rainMm} thresholdLabel="50 mm" />
            </div>

            <div className="fw-instrument-readout">
              <strong className={selected.rainMm === null ? 'fw-instrument-missing' : 'fw-instrument-value'}>
                {selected.rainMm === null ? (
                  t('risk.unavailable')
                ) : (
                  <bdi dir="ltr">{flowFmt.format(selected.rainMm)} <small>mm</small></bdi>
                )}
              </strong>
              <p className="fw-instrument-sub">{t('risk.rainThreshold', { value: '50 mm' })}</p>
            </div>

            {selected.rainMm === 0 && (
              <p className="fw-instrument-note">{t('risk.instruments.emptyTube')}</p>
            )}
          </article>

          {riverFlowVerified && (
            <article className="fw-instrument-card">
              <div className="fw-instrument-head">
                <h3>{t('risk.instruments.riverTubes')}</h3>
                <span className="fw-driver-status" data-tone={ratioTone}>
                  {t(riverStatusKey)}
                </span>
              </div>

              <div className="fw-instrument-stage">
                <RiverComparisonTubes
                  discharge={selected.discharge}
                  baseline={selected.baseline}
                  ratio={selected.ratio}
                  ratioTone={ratioTone}
                  typicalLabel={t('risk.instruments.typicalShort')}
                  modeledLabel={t('risk.instruments.forecastShort')}
                />
              </div>

              <div className="fw-instrument-readout">
                <span className="fw-instrument-ratio-label">{t('risk.ratio')}</span>
                <strong className={selected.ratio === null ? 'fw-instrument-missing' : 'fw-instrument-value'}>
                  {selected.ratio === null ? (
                    t('risk.unavailable')
                  ) : (
                    <bdi dir="ltr">{flowFmt.format(selected.ratio)} <small>×</small></bdi>
                  )}
                </strong>
                <p className="fw-instrument-sub">{t('risk.flowThresholds')}</p>
              </div>

              <dl className="fw-instrument-pair">
                <div>
                  <dt>{t('risk.discharge')}</dt>
                  <dd className={selected.discharge === null ? 'fw-instrument-missing' : undefined}>
                    {selected.discharge === null ? (
                      t('risk.unavailable')
                    ) : (
                      <bdi dir="ltr">{flowFmt.format(selected.discharge)} <small>m³/s</small></bdi>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>{t('risk.baseline')}</dt>
                  <dd className={selected.baseline === null ? 'fw-instrument-missing' : undefined}>
                    {selected.baseline === null ? (
                      t('risk.unavailable')
                    ) : (
                      <bdi dir="ltr">{flowFmt.format(selected.baseline)} <small>m³/s</small></bdi>
                    )}
                  </dd>
                </div>
              </dl>
            </article>
          )}
        </div>
      </section>

      <div className="fw-mid-grid">
      <section className="fw-card fw-risk-guide-card" aria-labelledby="risk-rules-title">
        <div className="fw-card-head">
          <h2 id="risk-rules-title">
            <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
              <path d="M10 2.4 4 5v4.6c0 4 2.6 7.4 6 8.5 3.4-1.1 6-4.5 6-8.5V5l-6-2.6Z" fill="#0f766e" />
              <path d="m7.5 10.2 1.8 1.8 3.4-3.6" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>{t('risk.howItWorks')}</span>
          </h2>
        </div>

        <ul className="fw-risk-scale-grid">
          {RISK_TIERS.map((tier) => (
            <li key={tier} data-level={tier} data-active={selectedLevel === tier ? 'true' : undefined}>
              <div className="fw-risk-tier-head">
                <DayStripIcon level={tier} />
                <strong>{t('risk.level.' + tier)}</strong>
                {TIER_THRESHOLD_TAG[tier] && (
                  <bdi dir="ltr" className="fw-risk-tier-tag">{TIER_THRESHOLD_TAG[tier]}</bdi>
                )}
              </div>
              <p>{t('risk.rules.' + tier)}</p>
            </li>
          ))}
        </ul>

        {area.highSusceptibilitySharePct != null && (
          <div className="fw-risk-susceptibility">
            <AreaSusceptibilityContext area={area} />
          </div>
        )}
      </section>

      <aside className="fw-card fw-risk-guidance-card" aria-labelledby="risk-guidance-title">
        <div className="fw-card-head">
          <h2 id="risk-guidance-title">
            <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
              <circle cx="10" cy="10" r="8" fill="#0f766e" fillOpacity=".15" stroke="#0f766e" strokeWidth="1.6" />
              <path d="M10 9v4.5M10 6.5h.01" stroke="#0f766e" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span>{t('risk.guidanceTitle')}</span>
          </h2>
        </div>

        <nav className="fw-resource-grid" aria-label={t('home.actionsLabel')}>
          <a
            href="https://ffd.pmd.gov.pk/"
            target="_blank"
            rel="noreferrer"
            className="fw-resource-tile"
          >
            <span className="fw-resource-icon">
              <GuidanceActionIcon kind="bulletins" />
            </span>
            <strong>{t('risk.bulletins')}</strong>
            <small dir="ltr">ffd.pmd.gov.pk ↗</small>
          </a>
          <Link to={'/alerts?' + new URLSearchParams({ area: area.id })} className="fw-resource-tile">
            <span className="fw-resource-icon">
              <GuidanceActionIcon kind="alerts" />
            </span>
            <strong>{t('alerts.follow')}</strong>
            <small>{t('risk.alertsNote')}</small>
          </Link>
          <Link to="/shelters" className="fw-resource-tile">
            <span className="fw-resource-icon">
              <GuidanceActionIcon kind="shelters" />
            </span>
            <strong>{t('atlas.findShelters')}</strong>
            <small>{t('atlas.sheltersNote')}</small>
          </Link>
          <Link to="/safety" className="fw-resource-tile">
            <span className="fw-resource-icon">
              <GuidanceActionIcon kind="safety" />
            </span>
            <strong>{t('atlas.safetySteps')}</strong>
            <small>{t('atlas.safetyNote')}</small>
          </Link>
        </nav>

        <div className="fw-risk-disclaimer-note">
          <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
            <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="M10 9v4.5M10 6.5h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <p>{t('common.disclaimer')}</p>
        </div>
      </aside>
      </div>
    </>
  )
}

export function RiskPage() {
  const { t } = useTranslation()
  const { areas, areaId, setAreaId, error, loading } = useSelectedArea()
  const [search, setSearch] = useSearchParams()
  const searchArea = search.get('area')
  const validSearchArea = Boolean(searchArea && areas.some((item) => item.id === searchArea))
  const appliedSearchAreaRef = useRef<string | null>(null)

  useEffect(() => {
    if (!searchArea) {
      appliedSearchAreaRef.current = null
      return
    }
    if (!areas.some((item) => item.id === searchArea)) return
    if (appliedSearchAreaRef.current === searchArea) return
    appliedSearchAreaRef.current = searchArea
    if (areaId !== searchArea) setAreaId(searchArea)
    setSearch((previous) => {
      const next = new URLSearchParams(previous)
      next.delete('area')
      return next
    }, { replace: true })
  }, [searchArea, areas, areaId, setAreaId, setSearch])

  const activeAreaId = validSearchArea ? searchArea : areaId
  const area = areas.find((item) => item.id === activeAreaId)
  const riverFlowVerified = area ? areaHasVerifiedRiverFlow(area) : false

  return (
    <div className="atlas-enter fw-risk-page">
      {area ? (
        <RiskContent
          key={area.id}
          area={area}
          riverFlowVerified={riverFlowVerified}
          selectedDate={search.get('date')}
          onSelectDate={(date) => {
            setSearch((previous) => {
              const next = new URLSearchParams(previous)
              next.set('date', date)
              return next
            }, { replace: true })
          }}
        />
      ) : loading ? (
        <div className="fw-dash-loading" role="status">
          <div className="fw-skeleton-hero" aria-hidden="true" />
          <div className="fw-skeleton-card" aria-hidden="true" />
          <p>{t('common.loading')}</p>
        </div>
      ) : error ? (
        <Banner tone="error">{t('risk.areasFailed')}</Banner>
      ) : (
        <Banner tone="warn">{t('risk.noAreas')}</Banner>
      )}
    </div>
  )
}
