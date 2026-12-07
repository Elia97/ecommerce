import { type Call, postgresError, rowsHarness } from '@test/helpers/fake-rows'
import { describe, expect, it } from 'vitest'

import { readAxes, readGrid, syncGrid } from '@/lib/db/variants'

const PRODUCT = '00000000-0000-4000-8000-000000000001'
const LIST = '00000000-0000-4000-8000-000000000002'
const VARIANT = '00000000-0000-4000-8000-000000000003'
const M = { id: '00000000-0000-4000-8000-0000000000aa', code: 'm' }
const L = { id: '00000000-0000-4000-8000-0000000000bb', code: 'l' }
const RED = { id: '00000000-0000-4000-8000-0000000000cc', code: 'red' }

const TEE = [{ code: 'tee' }]

function isCodeRead(text: string) {
  return text.startsWith('select "product"."code"')
}

function insertOf(calls: Call[]) {
  const call = calls.find((c) => c.text.includes('insert into "product_variant"'))
  if (!call) throw new Error('no insert was sent')
  return call
}

describe('readGrid', () => {
  it('reads the cells with their price on the list, and the axes in use, in one snapshot', async () => {
    const { db, calls, client } = rowsHarness((text) => {
      if (text.includes('from "product_variant"\n    left join')) {
        return [{ variant_id: VARIANT, size_id: M.id, color_id: null, sku: 'TEE-M', amount_cents: 1900 }]
      }
      return text.includes('from "size"') ? [M] : []
    })

    expect(await readGrid(db, PRODUCT, LIST)).toEqual({
      sizes: [M],
      colors: [],
      cells: [{ variantId: VARIANT, sizeId: M.id, colorId: null, sku: 'TEE-M', amountCents: 1900 }],
    })
    expect(client.transaction).toHaveBeenCalledOnce()
    expect(calls[0]?.params).toEqual([LIST, PRODUCT])
  })
})

describe('readAxes', () => {
  it('reads the sizes and the colours in use', async () => {
    const { db } = rowsHarness((text) => (text.includes('from "color"') ? [RED] : [M]))

    expect(await readAxes(db, PRODUCT)).toEqual({ sizes: [M], colors: [RED] })
  })
})

describe('syncGrid', () => {
  it('adds the combinations of the new axes to the ones in use, with a SKU from the code in the database', async () => {
    const { db, calls } = rowsHarness((text) => {
      if (isCodeRead(text)) return TEE
      if (text.includes('from "size"')) return [M]
      if (text.includes('insert into')) return [{ id: 'a' }, { id: 'b' }]
      return []
    })

    expect(await syncGrid(db, { productId: PRODUCT, sizes: [L], colors: [RED] })).toEqual({ created: 2 })
    const skus = insertOf(calls).params.filter((param) => typeof param === 'string' && param.startsWith('TEE'))
    expect(skus).toEqual(['TEE-M-RED', 'TEE-L-RED'])
    expect(insertOf(calls).text).toContain('on conflict (product_id, size_id, color_id) do nothing')
  })

  it('drops the variant without an axis once the product has one', async () => {
    const { db, calls } = rowsHarness((text) => (isCodeRead(text) ? TEE : []))

    await syncGrid(db, { productId: PRODUCT, sizes: [M], colors: [RED] })

    const drop = calls.find((c) => c.text.includes('delete from "product_variant"'))
    expect(drop?.text).toContain('("product_variant"."size_id" is null or "product_variant"."color_id" is null)')
  })

  it('keeps the single variant of a product without axes', async () => {
    const { db, calls } = rowsHarness((text) => (isCodeRead(text) ? TEE : []))

    await syncGrid(db, { productId: PRODUCT, sizes: [], colors: [] })

    expect(calls.some((c) => c.text.includes('delete'))).toBe(false)
    expect(insertOf(calls).params).toEqual([expect.any(String), PRODUCT, null, null, 'TEE'])
  })

  it('writes nothing for a product that no longer exists', async () => {
    const { db, calls } = rowsHarness(() => [])

    expect(await syncGrid(db, { productId: PRODUCT, sizes: [M], colors: [] })).toBe('not-found')
    expect(calls.some((c) => c.text.includes('insert into'))).toBe(false)
  })

  it.each([
    ['23505', 'product_variant_sku_unique', 'sku-taken'],
    ['23503', 'product_variant_product_id_product_id_fk', 'not-found'],
  ])('answers %s on %s as %s', async (code, constraint, outcome) => {
    const { db } = rowsHarness((text) => {
      if (text.includes('insert into')) throw postgresError(code, constraint)
      return isCodeRead(text) ? TEE : []
    })

    expect(await syncGrid(db, { productId: PRODUCT, sizes: [M], colors: [] })).toBe(outcome)
  })
})
