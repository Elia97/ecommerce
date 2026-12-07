import { checkSql, foreignKey } from '@test/helpers/drizzle-tables'
import { getTableColumns } from 'drizzle-orm'
import { getTableConfig } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import { user } from '@/lib/db/schema/auth'
import { price, priceList, pricingSchema, userPriceList } from '@/lib/db/schema/pricing'

describe('pricingSchema', () => {
  it('carries the lists, their prices and the list assigned to a customer', () => {
    expect(Object.keys(pricingSchema).sort()).toEqual(['price', 'priceList', 'userPriceList'])
  })
})

describe('priceList', () => {
  it('allows a single default list, through a partial unique index', () => {
    const index = getTableConfig(priceList).indexes.find((i) => i.config.name === 'price_list_single_default_idx')
    expect(index?.config.unique).toBe(true)
    expect(index?.config.where).toBeDefined()
  })

  it('holds an ISO 4217 currency code', () => {
    expect(checkSql(priceList, 'price_list_currency_iso_4217')).toBe(`"price_list"."currency" ~ '^[A-Z]{3}$'`)
  })

  it('carries no market of its own', () => {
    expect(Object.keys(getTableColumns(priceList)).filter((name) => /market/i.test(name))).toEqual([])
  })
})

describe('price', () => {
  it('holds one amount in cents per list and variant, never below zero', () => {
    expect(getTableConfig(price).primaryKeys[0]?.columns.map((c) => c.name)).toEqual(['price_list_id', 'variant_id'])
    expect(checkSql(price, 'price_amount_cents_positive')).toBe('"price"."amount_cents" >= 0')
  })

  it('goes away with its list or its variant', () => {
    expect(foreignKey(price, 'price_list_id')?.onDelete).toBe('cascade')
    expect(foreignKey(price, 'variant_id')?.onDelete).toBe('cascade')
  })
})

describe('userPriceList', () => {
  it('gives a customer one list, and keeps a list that is still assigned', () => {
    expect(getTableColumns(userPriceList).userId.primary).toBe(true)
    expect(foreignKey(userPriceList, 'user_id')?.reference().foreignTable).toBe(user)
    expect(foreignKey(userPriceList, 'user_id')?.onDelete).toBe('cascade')
    expect(foreignKey(userPriceList, 'price_list_id')?.onDelete).toBe('restrict')
  })
})
