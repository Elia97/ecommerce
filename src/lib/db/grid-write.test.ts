import { postgresError, rowsHarness } from '@test/helpers/fake-rows'
import { describe, expect, it } from 'vitest'

import { saveGrid } from '@/lib/db/grid-write'

const LIST = '00000000-0000-4000-8000-000000000002'
const A = '00000000-0000-4000-8000-0000000000aa'
const B = '00000000-0000-4000-8000-0000000000bb'

describe('saveGrid', () => {
  it('writes the SKUs, the prices and the cleared prices in one transaction', async () => {
    const { db, calls, client } = rowsHarness(() => [])

    const saved = await saveGrid(db, LIST, [
      { variantId: A, sku: 'TEE-M', amountCents: 1900 },
      { variantId: B, amountCents: null },
    ])

    expect(saved).toBe('applied')
    expect(client.transaction).toHaveBeenCalledOnce()
    expect(calls).toHaveLength(4)
    expect(calls[1]?.text).toContain('update "product_variant"')
    expect(calls[1]?.params).toEqual([A, 'TEE-M'])
    expect(calls[2]?.text).toContain('on conflict (price_list_id, variant_id) do update')
    expect(calls[2]?.params).toEqual([LIST, A, 1900])
    expect(calls[3]?.text).toContain('delete from "price"')
    expect(calls[3]?.params).toEqual([LIST, B])
  })

  it('leaves the price alone when the edit does not name one', async () => {
    const { db, calls } = rowsHarness(() => [])

    await saveGrid(db, LIST, [{ variantId: A, sku: 'TEE-M' }])

    expect(calls).toHaveLength(2)
  })

  it('frees the SKUs it rewrites before writing them, so two variants can swap theirs', async () => {
    const { db, calls } = rowsHarness(() => [])

    await saveGrid(db, LIST, [
      { variantId: A, sku: 'TEE-L' },
      { variantId: B, sku: 'TEE-M' },
    ])

    expect(calls[0]?.text).toContain('set sku = id::text where "product_variant"."id" in')
    expect(calls[0]?.params).toEqual([A, B])
    expect(calls[1]?.params).toEqual([A, 'TEE-L', B, 'TEE-M'])
  })

  it.each([
    ['23505', 'product_variant_sku_unique', 'sku-taken'],
    ['23503', 'price_price_list_id_price_list_id_fk', 'not-found'],
    ['23503', 'price_variant_id_product_variant_id_fk', 'not-found'],
  ])('answers %s on %s as %s', async (code, constraint, outcome) => {
    const { db } = rowsHarness(() => {
      throw postgresError(code, constraint)
    })

    expect(await saveGrid(db, LIST, [{ variantId: A, sku: 'TEE-M', amountCents: 1900 }])).toBe(outcome)
  })

  it('sends nothing when no edit changes anything', async () => {
    const { db, calls } = rowsHarness(() => [])

    await saveGrid(db, LIST, [{ variantId: A }])

    expect(calls).toHaveLength(0)
  })
})
