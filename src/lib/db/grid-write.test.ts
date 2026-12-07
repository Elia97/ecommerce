import { rowsHarness } from '@test/helpers/fake-rows'
import { describe, expect, it } from 'vitest'

import { saveGrid } from '@/lib/db/grid-write'

const LIST = '00000000-0000-4000-8000-000000000002'
const A = '00000000-0000-4000-8000-0000000000aa'
const B = '00000000-0000-4000-8000-0000000000bb'

describe('saveGrid', () => {
  it('writes the SKUs, the prices and the cleared prices in one transaction', async () => {
    const { db, calls, client } = rowsHarness(() => [])

    await saveGrid(db, LIST, [
      { variantId: A, sku: 'TEE-M', amountCents: 1900 },
      { variantId: B, amountCents: null },
    ])

    expect(client.transaction).toHaveBeenCalledOnce()
    expect(calls).toHaveLength(3)
    expect(calls[0]?.text).toContain('update "product_variant"')
    expect(calls[0]?.params).toEqual([A, 'TEE-M'])
    expect(calls[1]?.text).toContain('on conflict (price_list_id, variant_id) do update')
    expect(calls[1]?.params).toEqual([LIST, A, 1900])
    expect(calls[2]?.text).toContain('delete from "price"')
    expect(calls[2]?.params).toEqual([LIST, B])
  })

  it('leaves the price alone when the edit does not name one', async () => {
    const { db, calls } = rowsHarness(() => [])

    await saveGrid(db, LIST, [{ variantId: A, sku: 'TEE-M' }])

    expect(calls).toHaveLength(1)
  })

  it('sends nothing when no edit changes anything', async () => {
    const { db, calls } = rowsHarness(() => [])

    await saveGrid(db, LIST, [{ variantId: A }])

    expect(calls).toHaveLength(0)
  })
})
