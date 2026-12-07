import { rowsHarness } from '@test/helpers/fake-rows'
import { describe, expect, it } from 'vitest'

import { listCatalogSlugs } from '@/lib/db/catalog-slugs'

const A = '00000000-0000-4000-8000-0000000000aa'
const B = '00000000-0000-4000-8000-0000000000bb'

describe('listCatalogSlugs', () => {
  it('groups the slugs by category and by product, in one snapshot', async () => {
    const { db, client } = rowsHarness((text) =>
      text.includes('from "category_translation"')
        ? [{ id: A, locale: 'it', slug: 'scarpe' }]
        : [
            { id: A, locale: 'it', slug: 'sneaker' },
            { id: B, locale: 'it', slug: 'stivale' },
          ],
    )

    expect(await listCatalogSlugs(db)).toEqual({
      categories: [{ it: 'scarpe' }],
      products: [{ it: 'sneaker' }, { it: 'stivale' }],
    })
    expect(client.transaction).toHaveBeenCalledOnce()
  })

  it('lists only published products', async () => {
    const { db, calls } = rowsHarness(() => [])

    await listCatalogSlugs(db)

    expect(calls[1]?.text).toContain('where "product"."is_published"')
  })

  it('drops a language the site does not route, which would yield a page nobody links', async () => {
    const { db } = rowsHarness(() => [
      { id: A, locale: 'it', slug: 'scarpe' },
      { id: A, locale: 'de', slug: 'schuhe' },
      { id: B, locale: 'de', slug: 'taschen' },
    ])

    expect((await listCatalogSlugs(db)).categories).toEqual([{ it: 'scarpe' }])
  })
})
