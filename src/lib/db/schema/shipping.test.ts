import { checkSql } from '@test/helpers/drizzle-tables'
import { getTableColumns } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'

import { carrier, shippingSchema } from '@/lib/db/schema/shipping'
import { TRACKING_CODE_PLACEHOLDER } from '@/lib/shipping/tracking'

describe('shippingSchema', () => {
  it('carries the carriers, and no zones or rates', () => {
    expect(Object.keys(shippingSchema)).toEqual(['carrier'])
  })
})

describe('carrier', () => {
  it('is known by a code that no two carriers share, and has the name the order shows', () => {
    const { code, name } = getTableColumns(carrier)
    expect([code.notNull, code.isUnique, name.notNull]).toEqual([true, true, true])
  })

  it('leaves the tracking address optional', () => {
    expect(getTableColumns(carrier).trackingUrl.notNull).toBe(false)
  })

  it('wants in the database an https address with the placeholder the panel replaces', () => {
    const template = checkSql(carrier, 'carrier_tracking_url_template')

    expect(template).toContain("like 'https://%'")
    expect(template).toContain(`'${TRACKING_CODE_PLACEHOLDER}'`)
    expect(template).not.toContain('$1')
  })
})
