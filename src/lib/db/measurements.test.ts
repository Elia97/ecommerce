import { lastCall, postgresError, rowsHarness } from '@test/helpers/fake-rows'
import { describe, expect, it } from 'vitest'

import { listMeasurementSizes, listMeasurements, saveMeasurements } from '@/lib/db/measurements'

const PRODUCT = '00000000-0000-4000-8000-000000000001'
const SIZE = '00000000-0000-4000-8000-0000000000aa'

describe('listMeasurementSizes', () => {
  it('offers the sizes of the variants and those already measured', async () => {
    const { db, calls } = rowsHarness(() => [{ id: SIZE, code: 'm' }])

    expect(await listMeasurementSizes(db, PRODUCT)).toEqual([{ id: SIZE, code: 'm' }])
    expect(lastCall(calls).text).toContain('union')
    expect(lastCall(calls).params).toEqual([PRODUCT, PRODUCT])
  })
})

describe('listMeasurements', () => {
  it('reads the measurements of a product in their order', async () => {
    const { db, calls } = rowsHarness(() => [{ size_id: SIZE, kind: 'length', value_mm: 420 }])

    expect(await listMeasurements(db, PRODUCT)).toEqual([{ sizeId: SIZE, kind: 'length', valueMm: 420 }])
    expect(lastCall(calls).text).toContain('order by "product_measurement"."position", "product_measurement"."kind"')
  })
})

describe('saveMeasurements', () => {
  it('replaces the measurements in one transaction, keeping the order as the position', async () => {
    const { db, calls, client } = rowsHarness(() => [])

    await saveMeasurements(db, PRODUCT, [
      { sizeId: SIZE, kind: 'length', valueMm: 420 },
      { sizeId: null, kind: 'width', valueMm: 90 },
    ])

    expect(client.transaction).toHaveBeenCalledOnce()
    expect(calls[0]?.text).toContain('delete from "product_measurement"')
    expect(calls[1]?.params).toEqual([
      expect.any(String),
      PRODUCT,
      SIZE,
      'length',
      420,
      0,
      expect.any(String),
      PRODUCT,
      null,
      'width',
      90,
      1,
    ])
  })

  it('only clears the measurements when none is left', async () => {
    const { db, calls, client } = rowsHarness(() => [])

    await saveMeasurements(db, PRODUCT, [])

    expect(client.transaction).not.toHaveBeenCalled()
    expect(calls).toHaveLength(1)
  })

  it.each([['product_measurement_product_id_product_id_fk'], ['product_measurement_size_id_size_id_fk']])(
    'answers not-found when Postgres refuses %s',
    async (constraint) => {
      const { db } = rowsHarness((text) => {
        if (text.includes('insert into')) throw postgresError('23503', constraint)
        return []
      })

      expect(await saveMeasurements(db, PRODUCT, [{ sizeId: SIZE, kind: 'length', valueMm: 500 }])).toBe('not-found')
    },
  )
})
