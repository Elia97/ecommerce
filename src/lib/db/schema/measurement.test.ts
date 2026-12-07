import { checkSql, foreignKey, migrations, uniqueOn } from '@test/helpers/drizzle-tables'
import { describe, expect, it } from 'vitest'

import { MEASUREMENT_KINDS } from '@/lib/db/measurement-kinds'
import { measurementSchema, productMeasurement } from '@/lib/db/schema/measurement'

describe('productMeasurement', () => {
  it('is the only table of the measurements', () => {
    expect(Object.keys(measurementSchema)).toEqual(['productMeasurement'])
  })

  it('holds one value per product, size and kind, even for the measurement of every size', () => {
    const key = uniqueOn(productMeasurement, 3)
    expect(key?.columns.map((c) => c.name)).toEqual(['product_id', 'size_id', 'kind'])
    expect(key?.nullsNotDistinct).toBe(true)
  })

  it('holds a positive length in millimetres', () => {
    expect(checkSql(productMeasurement, 'product_measurement_value_positive')).toBe(
      '"product_measurement"."value_mm" > 0',
    )
  })

  it('closes the kind on the ones the code knows, written into the check and not bound', () => {
    const check = checkSql(productMeasurement, 'product_measurement_kind_known')
    expect(check).not.toContain('$1')
    const migration = migrations().find(([, text]) => text.includes('product_measurement_kind_known'))?.[1]
    for (const kind of MEASUREMENT_KINDS) {
      expect(check).toContain(`'${kind}'`)
      expect(migration).toContain(`'${kind}'`)
    }
  })

  it('goes away with the product, and keeps a size still measured', () => {
    expect(foreignKey(productMeasurement, 'product_id')?.onDelete).toBe('cascade')
    expect(foreignKey(productMeasurement, 'size_id')?.onDelete).toBe('restrict')
  })
})
