import { foreignKey, indexedColumns, uniqueOn } from '@test/helpers/drizzle-tables'
import { getTableConfig } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import { categoryTranslation, productCategory, taxonomySchema } from '@/lib/db/schema/taxonomy'

describe('taxonomySchema', () => {
  it('carries the category texts and the links between products and categories', () => {
    expect(Object.keys(taxonomySchema).sort()).toEqual(['categoryTranslation', 'productCategory'])
  })
})

describe('categoryTranslation', () => {
  it('holds one row per category and locale, with the slug unique inside a language', () => {
    expect(getTableConfig(categoryTranslation).primaryKeys[0]?.columns.map((c) => c.name)).toEqual([
      'category_id',
      'locale',
    ])
    expect(uniqueOn(categoryTranslation, 2)?.columns.map((c) => c.name)).toEqual(['locale', 'slug'])
    expect(foreignKey(categoryTranslation, 'category_id')?.onDelete).toBe('cascade')
  })
})

describe('productCategory', () => {
  it('links a product to a category once, and goes away with either', () => {
    expect(getTableConfig(productCategory).primaryKeys[0]?.columns.map((c) => c.name)).toEqual([
      'product_id',
      'category_id',
    ])
    expect(foreignKey(productCategory, 'product_id')?.onDelete).toBe('cascade')
    expect(foreignKey(productCategory, 'category_id')?.onDelete).toBe('cascade')
  })

  it('indexes the lookup from the category side, which the primary key does not lead with', () => {
    expect(indexedColumns(productCategory, 'product_category_category_idx')).toEqual(['category_id'])
  })
})
