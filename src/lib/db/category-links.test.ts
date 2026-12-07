import { lastCall, postgresError, rowsHarness } from '@test/helpers/fake-rows'
import { describe, expect, it } from 'vitest'

import { listCategoryChoices, listCategoryLinks, saveCategoryLinks } from '@/lib/db/category-links'

const PRODUCT = '00000000-0000-4000-8000-000000000001'
const SHOES = '00000000-0000-4000-8000-0000000000aa'
const BAGS = '00000000-0000-4000-8000-0000000000bb'

describe('listCategoryChoices', () => {
  it('names every category in the language asked, falling back to its code', async () => {
    const { db, calls } = rowsHarness(() => [{ id: SHOES, code: 'scarpe', name: 'Scarpe' }])

    expect(await listCategoryChoices(db, 'it')).toEqual([{ id: SHOES, code: 'scarpe', name: 'Scarpe' }])
    expect(lastCall(calls).text).toContain('coalesce("category_translation"."name", "category"."code") as name')
    expect(lastCall(calls).params).toEqual(['it'])
  })
})

describe('listCategoryLinks', () => {
  it('reads the categories of one product in the order it was given', async () => {
    const { db, calls } = rowsHarness(() => [])

    await listCategoryLinks(db, PRODUCT, 'it')

    expect(lastCall(calls).text).toContain('order by "product_category"."position", "category"."code"')
    expect(lastCall(calls).params).toEqual(['it', PRODUCT])
  })
})

describe('saveCategoryLinks', () => {
  it('replaces the links in one transaction, keeping the order as the position', async () => {
    const { db, calls, client } = rowsHarness(() => [])

    await saveCategoryLinks(db, PRODUCT, [BAGS, SHOES])

    expect(client.transaction).toHaveBeenCalledOnce()
    expect(calls[0]?.text).toContain('delete from "product_category"')
    expect(calls[1]?.params).toEqual([PRODUCT, BAGS, 0, PRODUCT, SHOES, 1])
  })

  it('only clears the links when none is left', async () => {
    const { db, calls, client } = rowsHarness(() => [])

    await saveCategoryLinks(db, PRODUCT, [])

    expect(client.transaction).not.toHaveBeenCalled()
    expect(calls).toHaveLength(1)
    expect(lastCall(calls).text).toContain('delete from "product_category"')
  })

  it.each([['product_category_product_id_product_id_fk'], ['product_category_category_id_category_id_fk']])(
    'answers not-found when Postgres refuses %s',
    async (constraint) => {
      const { db } = rowsHarness((text) => {
        if (text.includes('insert into')) throw postgresError('23503', constraint)
        return []
      })

      expect(await saveCategoryLinks(db, PRODUCT, [SHOES])).toBe('not-found')
    },
  )
})
