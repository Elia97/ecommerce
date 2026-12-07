import { openTestDb, testDatabaseUrl } from '@test/helpers/neon-branch'
import { asc, eq, like } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createCategory, saveCategoryTranslations } from '@/lib/db/categories'
import { saveCategoryLinks } from '@/lib/db/category-links'
import { saveGrid } from '@/lib/db/grid-write'
import { saveMeasurements } from '@/lib/db/measurements'
import { ensureSizes } from '@/lib/db/palette'
import { createPriceList, listPriceLists, removePriceList, setDefaultPriceList } from '@/lib/db/price-lists'
import { createProduct, type ProductTranslationInput, updateProduct } from '@/lib/db/products'
import { category, product, productVariant, size } from '@/lib/db/schema/catalog'
import { priceList } from '@/lib/db/schema/pricing'
import { readGrid, syncGrid } from '@/lib/db/variants'

const url = testDatabaseUrl()
const run = crypto.randomUUID().slice(0, 8)

function code(name: string) {
  return `${name}-${run}`
}

function named(name: string): ProductTranslationInput {
  return { locale: 'it', name, summary: null, description: null, slug: code(name.toLowerCase()) }
}

const db = openTestDb(url ?? 'postgresql://unused@localhost/unused')

afterAll(async () => {
  if (!url) return
  await db.delete(product).where(like(product.code, `%-${run}`))
  await db.delete(category).where(like(category.code, `%-${run}`))
  await db.delete(priceList).where(like(priceList.code, `%-${run}`))
  await db.delete(size).where(like(size.code, `%-${run}`))
})

async function newProduct(productCode: string, translations: ProductTranslationInput[] = []) {
  const created = await createProduct(db, { code: productCode, position: 0, translations })
  if (typeof created !== 'object') throw new Error(`product ${productCode}: ${created}`)
  return created.id
}

async function variantsOf(productId: string) {
  const rows = await db
    .select({ id: productVariant.id, sku: productVariant.sku })
    .from(productVariant)
    .where(eq(productVariant.productId, productId))
    .orderBy(asc(productVariant.sku))
  return (index: number) => {
    const row = rows[index]
    if (!row) throw new Error(`no variant ${index} of ${productId}`)
    return row
  }
}

async function listId(listCode: string) {
  const found = (await listPriceLists(db)).find((list) => list.code === listCode)
  if (!found) throw new Error(`no list ${listCode}`)
  return found.id
}

describe.skipIf(!url)('the catalog on the test branch', () => {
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
    const productId = await newProduct(code('tee'))
    const [variant] = await db
      .select({ id: productVariant.id })
      .from(productVariant)
      .where(eq(productVariant.productId, productId))
    const list = await listId(code('a'))

    await saveGrid(db, list, [{ variantId: variant?.id ?? '', amountCents: 1900 }])

    expect(await removePriceList(db, list)).toBe(false)
  })

  it('refuses a second variant with the same absent axes', async () => {
    const productId = await newProduct(code('cap'))

    const duplicate = db.insert(productVariant).values({ productId, sku: code('CAP-2') })

    await expect(duplicate).rejects.toThrow()
  })

  it('refuses a category slug another category holds in the same language', async () => {
    const shoes = await createCategory(db, code('shoes'), 0)
    const boots = await createCategory(db, code('boots'), 1)
    const slug = { locale: 'it' as const, name: 'Scarpe', description: null, slug: code('scarpe') }

    expect(await saveCategoryTranslations(db, shoes ?? '', [slug])).toBe('applied')
    expect(await saveCategoryTranslations(db, boots ?? '', [slug])).toBe('slug-taken')
  })
})

describe.skipIf(!url)('the conflicts of the catalog on the test branch', () => {
  beforeAll(async () => {
    await createPriceList(db, { code: code('c'), currency: 'EUR' })
  })

  it('answers the taken code and the taken slug of a product instead of failing', async () => {
    await newProduct(code('bag'), [named('Borsa')])
    const other = await newProduct(code('bag-two'))

    expect(await createProduct(db, { code: code('bag'), position: 0, translations: [] })).toBe('code-taken')
    expect(await createProduct(db, { code: code('bag-three'), position: 0, translations: [named('Borsa')] })).toBe(
      'slug-taken',
    )
    const update = { code: code('bag-two'), position: 0, isPublished: false, translations: [named('Borsa')] }
    expect(await updateProduct(db, other, update)).toBe('slug-taken')
    expect(await updateProduct(db, other, { ...update, code: code('bag'), translations: [] })).toBe('code-taken')
  })

  it('answers a generated SKU that a variant already holds by hand', async () => {
    const variant = await variantsOf(await newProduct(code('pen')))
    await saveGrid(db, await listId(code('c')), [{ variantId: variant(0).id, sku: code('mug').toUpperCase() }])

    expect(await createProduct(db, { code: code('mug'), position: 0, translations: [] })).toBe('sku-taken')
  })

  it('swaps the SKUs of two variants and saves the price sent with them', async () => {
    const productId = await newProduct(code('shirt'))
    const sizes = await ensureSizes(db, [code('S'), code('M')])
    expect(await syncGrid(db, { productId, sizes, colors: [] })).toEqual({ created: 2 })
    const variant = await variantsOf(productId)
    const [first, second] = [variant(0), variant(1)]
    const list = await listId(code('c'))

    const swapped = await saveGrid(db, list, [
      { variantId: first.id, sku: second.sku, amountCents: 2500 },
      { variantId: second.id, sku: first.sku },
    ])

    expect(swapped).toBe('applied')
    const { cells } = await readGrid(db, productId, list)
    expect(cells.find((row) => row.variantId === first.id)).toMatchObject({ sku: second.sku, amountCents: 2500 })
    expect(await saveGrid(db, list, [{ variantId: first.id, sku: first.sku }])).toBe('sku-taken')
  })
})

describe.skipIf(!url)('the references of a catalog save on the test branch', () => {
  it('answers not-found when what a save points to was deleted', async () => {
    const productId = await newProduct(code('gone'))
    const variant = await variantsOf(productId)
    await createPriceList(db, { code: code('gone'), currency: 'EUR' })
    const list = await listId(code('gone'))
    const shelf = (await createCategory(db, code('shelf'), 2)) ?? ''
    await db.delete(priceList).where(eq(priceList.id, list))
    await db.delete(category).where(eq(category.id, shelf))

    expect(await saveGrid(db, list, [{ variantId: variant(0).id, amountCents: 100 }])).toBe('not-found')
    expect(await saveCategoryTranslations(db, shelf, [{ ...named('Mensola'), description: null }])).toBe('not-found')
    expect(await saveCategoryLinks(db, productId, [shelf])).toBe('not-found')

    await db.delete(product).where(eq(product.id, productId))
    const input = { code: code('gone'), position: 0, isPublished: false, translations: [named('Via')] }
    expect(await updateProduct(db, productId, input)).toBe('not-found')
    expect(await syncGrid(db, { productId, sizes: [], colors: [] })).toBe('not-found')
    expect(await saveMeasurements(db, productId, [{ sizeId: null, kind: 'length', valueMm: 400 }])).toBe('not-found')
  })
})
