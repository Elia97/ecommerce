import { type Call, lastCall, postgresError, rowsHarness } from '@test/helpers/fake-rows'
import { describe, expect, it } from 'vitest'

import { createProduct, getProduct, listProducts, type ProductTranslationInput, updateProduct } from '@/lib/db/products'

const ID = '00000000-0000-4000-8000-000000000001'
const IT: ProductTranslationInput = {
  locale: 'it',
  name: 'Maglietta',
  summary: null,
  description: null,
  slug: 'maglietta',
}

function callWith(calls: Call[], fragment: string) {
  return calls.find((call) => call.text.includes(fragment))
}

describe('listProducts', () => {
  it('names each product in the language asked, with its variants and its languages', async () => {
    const { db, calls } = rowsHarness(() => [
      { id: ID, code: 'tee', name: 'Maglietta', variant_count: 3, position: 0, is_published: true, locales: ['it'] },
    ])

    expect(await listProducts(db, 'it')).toEqual([
      { id: ID, code: 'tee', name: 'Maglietta', variantCount: 3, position: 0, isPublished: true, locales: ['it'] },
    ])
    expect(lastCall(calls).text).toContain('coalesce("product_translation"."name", "product"."code") as name')
  })
})

describe('getProduct', () => {
  it('reads the product and its texts in one snapshot', async () => {
    const { db, client } = rowsHarness((text) =>
      text.includes('from "product_translation"') ? [IT] : [{ id: ID, code: 'tee', position: 1, is_published: false }],
    )

    expect(await getProduct(db, ID)).toEqual({
      id: ID,
      code: 'tee',
      position: 1,
      isPublished: false,
      translations: [IT],
    })
    expect(client.transaction).toHaveBeenCalledOnce()
  })

  it('answers null for an id that is not a UUID, without asking the database', async () => {
    const { db, calls } = rowsHarness(() => [])

    expect(await getProduct(db, 'tee')).toBeNull()
    expect(calls).toHaveLength(0)
  })

  it('answers null for a product that does not exist', async () => {
    expect(await getProduct(rowsHarness(() => []).db, ID)).toBeNull()
  })
})

describe('createProduct', () => {
  it('creates the product unpublished, with its texts and its single variant, in one transaction', async () => {
    const { db, calls, client } = rowsHarness(() => [])

    const created = await createProduct(db, { code: 'tee', position: 0, translations: [IT] })
    const id = typeof created === 'object' ? created.id : ''

    expect(id).not.toBe('')
    expect(client.transaction).toHaveBeenCalledOnce()
    expect(calls[0]?.text).not.toContain('is_published')
    expect(calls[0]?.params).toEqual([id, 'tee', 0])
    expect(callWith(calls, 'insert into "product_translation"')?.params).toEqual([
      id,
      'it',
      'Maglietta',
      null,
      null,
      'maglietta',
    ])
    expect(callWith(calls, 'insert into "product_variant"')?.params).toEqual([
      expect.any(String),
      id,
      null,
      null,
      'TEE',
    ])
  })

  it('writes no text when there is none', async () => {
    const { db, calls } = rowsHarness(() => [])

    await createProduct(db, { code: 'tee', position: 0, translations: [] })

    expect(callWith(calls, 'product_translation')).toBeUndefined()
  })

  it.each([
    ['product_code_unique', 'code-taken'],
    ['product_translation_locale_slug_unique', 'slug-taken'],
    ['product_variant_sku_unique', 'sku-taken'],
  ])('answers the conflict when Postgres refuses %s', async (constraint, outcome) => {
    const { db } = rowsHarness(() => {
      throw postgresError('23505', constraint)
    })

    expect(await createProduct(db, { code: 'tee', position: 0, translations: [IT] })).toBe(outcome)
  })
})

describe('updateProduct', () => {
  const INPUT = { code: 'tee', position: 2, isPublished: true, translations: [IT] }

  it('rewrites the product and upserts its texts', async () => {
    const { db, calls } = rowsHarness(() => [{ id: ID }])

    expect(await updateProduct(db, ID, INPUT)).toBe('applied')
    expect(callWith(calls, 'update "product"')?.params).toEqual(['tee', 2, true, ID])
    expect(callWith(calls, 'on conflict (product_id, locale) do update')).toBeDefined()
  })

  it('answers not-found for a product that does not exist, or an id that is not a UUID', async () => {
    expect(await updateProduct(rowsHarness(() => []).db, ID, { ...INPUT, translations: [] })).toBe('not-found')
    expect(await updateProduct(rowsHarness(() => []).db, 'tee', INPUT)).toBe('not-found')
  })

  it.each([
    ['23505', 'product_code_unique', 'code-taken'],
    ['23505', 'product_translation_locale_slug_unique', 'slug-taken'],
    ['23503', 'product_translation_product_id_product_id_fk', 'not-found'],
  ])('answers %s on %s as %s', async (code, constraint, outcome) => {
    const { db } = rowsHarness(() => {
      throw postgresError(code, constraint)
    })

    expect(await updateProduct(db, ID, INPUT)).toBe(outcome)
  })
})
