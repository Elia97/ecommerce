import { foreignKey, uniqueOn } from '@test/helpers/drizzle-tables'
import { getTableColumns, getTableName } from 'drizzle-orm'
import { getTableConfig } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import {
  catalogSchema,
  category,
  color,
  colorTranslation,
  product,
  productTranslation,
  productVariant,
} from '@/lib/db/schema/catalog'

describe('catalogSchema', () => {
  it('carries the catalog tables, and none of the choices a project makes for itself', () => {
    expect(Object.keys(catalogSchema).sort()).toEqual([
      'category',
      'color',
      'colorTranslation',
      'product',
      'productTranslation',
      'productVariant',
      'size',
    ])
  })

  it.each(Object.entries(catalogSchema))(
    '%s names its columns in snake_case, the way a hand-written query expects',
    (_key, table) => {
      for (const column of Object.values(getTableColumns(table))) expect(column.name).toMatch(/^[a-z]+(_[a-z]+)*$/)
      expect(getTableName(table)).toMatch(/^[a-z]+(_[a-z]+)*$/)
    },
  )
})

describe('product', () => {
  it('is identified by a unique code and starts unpublished', () => {
    const columns = getTableColumns(product)
    expect(columns.code.isUnique).toBe(true)
    expect(columns.isPublished.default).toBe(false)
  })

  it('holds no price, no category and no stock of its own', () => {
    expect(Object.keys(getTableColumns(product)).filter((name) => /price|categor|stock/i.test(name))).toEqual([])
  })
})

describe('productVariant', () => {
  it('treats size and colour as independent axes, both optional', () => {
    const columns = getTableColumns(productVariant)
    expect(columns.sizeId.notNull).toBe(false)
    expect(columns.colorId.notNull).toBe(false)
  })

  it('gives every combination a unique SKU', () => {
    expect(getTableColumns(productVariant).sku.isUnique).toBe(true)
  })

  it('rejects a duplicate combination even when an axis is absent', () => {
    const combination = uniqueOn(productVariant, 3)
    expect(combination?.columns.map((c) => c.name)).toEqual(['product_id', 'size_id', 'color_id'])
    expect(combination?.nullsNotDistinct).toBe(true)
  })

  it('keeps a size or a colour that is still in use', () => {
    expect(foreignKey(productVariant, 'size_id')?.onDelete).toBe('restrict')
    expect(foreignKey(productVariant, 'color_id')?.onDelete).toBe('restrict')
  })
})

describe('translations', () => {
  it('holds one row per product and locale, with the slug unique inside a language', () => {
    const config = getTableConfig(productTranslation)
    expect(config.primaryKeys[0]?.columns.map((c) => c.name)).toEqual(['product_id', 'locale'])
    expect(uniqueOn(productTranslation, 2)?.columns.map((c) => c.name)).toEqual(['locale', 'slug'])
  })

  it('holds one row per colour and locale, and goes away with the colour', () => {
    expect(getTableConfig(colorTranslation).primaryKeys[0]?.columns.map((c) => c.name)).toEqual(['color_id', 'locale'])
    expect(foreignKey(colorTranslation, 'color_id')?.onDelete).toBe('cascade')
  })

  it('leaves a colour swatch optional', () => {
    expect(getTableColumns(color).hex.notNull).toBe(false)
  })
})

describe('deleting a product', () => {
  it.each([
    ['productTranslation', productTranslation],
    ['productVariant', productVariant],
  ])('takes %s with it', (_name, table) => {
    expect(foreignKey(table, 'product_id')?.onDelete).toBe('cascade')
  })
})

describe('timestamps', () => {
  it.each([
    ['category', category],
    ['product', product],
    ['productVariant', productVariant],
  ])('%s moves updatedAt on every write, instead of freezing at creation', (_name, table) => {
    const updatedAt = getTableColumns(table).updatedAt
    expect(updatedAt.onUpdateFn?.()).toBeInstanceOf(Date)
  })
})
