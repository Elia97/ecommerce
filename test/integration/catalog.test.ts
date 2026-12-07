import { openTestDb, testDatabaseUrl } from '@test/helpers/neon-branch'
import { eq, like } from 'drizzle-orm'
import { afterAll, describe, expect, it } from 'vitest'

import { createCategory, saveCategoryTranslations } from '@/lib/db/categories'
import { saveGrid } from '@/lib/db/grid-write'
import { createPriceList, listPriceLists, removePriceList, setDefaultPriceList } from '@/lib/db/price-lists'
import { createProduct } from '@/lib/db/products'
import { category, product, productVariant } from '@/lib/db/schema/catalog'
import { priceList } from '@/lib/db/schema/pricing'

const url = testDatabaseUrl()
const run = crypto.randomUUID().slice(0, 8)

function code(name: string) {
  return `${name}-${run}`
}

describe.skipIf(!url)('the catalog on the test branch', () => {
  const db = openTestDb(url ?? '')

  afterAll(async () => {
    await db.delete(product).where(like(product.code, `%-${run}`))
    await db.delete(category).where(like(category.code, `%-${run}`))
    await db.delete(priceList).where(like(priceList.code, `%-${run}`))
  })

  async function listId(listCode: string) {
    const found = (await listPriceLists(db)).find((list) => list.code === listCode)
    if (!found) throw new Error(`no list ${listCode}`)
    return found.id
  }

  it('moves the default from one list to another, never holding two', async () => {
    await createPriceList(db, { code: code('a'), currency: 'EUR' })
    await createPriceList(db, { code: code('b'), currency: 'EUR' })
    const [a, b] = [await listId(code('a')), await listId(code('b'))]

    expect(await setDefaultPriceList(db, a)).toBe(true)
    expect(await setDefaultPriceList(db, b)).toBe(true)

    const defaults = (await listPriceLists(db)).filter((list) => list.isDefault).map((list) => list.id)
    expect(defaults).toEqual([b])
  })

  it('keeps a list that prices a variant', async () => {
    const productId = await createProduct(db, { code: code('tee'), position: 0, translations: [] })
    const [variant] = await db
      .select({ id: productVariant.id })
      .from(productVariant)
      .where(eq(productVariant.productId, productId))
    const list = await listId(code('a'))

    await saveGrid(db, list, [{ variantId: variant?.id ?? '', amountCents: 1900 }])

    expect(await removePriceList(db, list)).toBe(false)
  })

  it('refuses a second variant with the same absent axes', async () => {
    const productId = await createProduct(db, { code: code('cap'), position: 0, translations: [] })

    const duplicate = db.insert(productVariant).values({ productId, sku: code('CAP-2') })

    await expect(duplicate).rejects.toThrow()
  })

  it('refuses a category slug another category holds in the same language', async () => {
    const shoes = await createCategory(db, code('shoes'), 0)
    const boots = await createCategory(db, code('boots'), 1)
    const slug = { locale: 'it' as const, name: 'Scarpe', description: null, slug: code('scarpe') }

    expect(await saveCategoryTranslations(db, shoes ?? '', [slug])).toBe(true)
    expect(await saveCategoryTranslations(db, boots ?? '', [slug])).toBe(false)
  })
})
