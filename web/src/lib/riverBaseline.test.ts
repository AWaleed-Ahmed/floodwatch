import { describe, expect, it } from 'vitest'
import { baselineLabelPosition } from './riverBaseline'

describe('baselineLabelPosition', () => {
  it('places the label above the line when the right-side discharge curve sits below or at baseline', () => {
    expect(baselineLabelPosition([0.11, 0.07, 0.04], 0.11, 0.14)).toBe('insideBottomRight')
    expect(baselineLabelPosition([0.25, 0.2, 0.11, 0.07, 0.04], 0.11, 0.31)).toBe('insideBottomRight')
  })

  it('places the label above the line when a right-side segment crosses through the below-line label band', () => {
    expect(baselineLabelPosition([0.02, 0.01, 0.01, 0.3], 0.15, 0.4)).toBe('insideBottomRight')
  })

  it('places the label above the line when the baseline is too close to the bottom axis', () => {
    expect(baselineLabelPosition([0.35, 0.38, 0.36], 0.05, 0.4)).toBe('insideBottomRight')
  })

  it('places the label below the line when right-side discharges stay clearly above the baseline', () => {
    expect(baselineLabelPosition([0.35, 0.38, 0.32], 0.11, 0.48)).toBe('insideTopRight')
  })
})
