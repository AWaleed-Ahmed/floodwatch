/**
 * Chooses whether the typical monsoon baseline label sits above ('insideBottomRight') or below
 * ('insideTopRight') the horizontal ReferenceLine so it does not collide with the right-hand
 * discharge curve or the bottom axis.
 */
export function baselineLabelPosition(
  discharges: Array<number | null>,
  baseline: number | null,
  yMax: number,
): 'insideBottomRight' | 'insideTopRight' {
  if (baseline == null || yMax <= 0) return 'insideBottomRight'
  if (baseline < yMax * 0.18) return 'insideBottomRight'

  const startIndex = Math.max(0, Math.floor(discharges.length / 2) - 1)
  const rightValues = discharges
    .slice(startIndex)
    .filter((value): value is number => value != null)

  if (rightValues.length === 0) return 'insideBottomRight'

  const minY = baseline - yMax * 0.25
  const maxY = baseline + yMax * 0.04

  for (let i = 0; i < rightValues.length; i++) {
    const current = rightValues[i]
    if (current >= minY && current <= maxY) return 'insideBottomRight'
    if (i > 0) {
      const prev = rightValues[i - 1]
      if (Math.max(prev, current) >= minY && Math.min(prev, current) <= maxY) {
        return 'insideBottomRight'
      }
    }
  }

  return 'insideTopRight'
}
