import { describe, expect, it } from 'vitest'

import { isMeasurementKind } from '@/lib/db/measurement-kinds'

describe('isMeasurementKind', () => {
  it('knows the kinds the measurement table accepts', () => {
    expect(isMeasurementKind('length')).toBe(true)
  })

  it('refuses one the table would reject', () => {
    expect(isMeasurementKind('weight')).toBe(false)
  })
})
