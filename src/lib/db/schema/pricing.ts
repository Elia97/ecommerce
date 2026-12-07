import { sql } from 'drizzle-orm'
import { boolean, check, integer, pgTable, primaryKey, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

import { user } from './auth'
import { productVariant } from './catalog'
import { timestamps } from './columns'

export const priceList = pgTable(
  'price_list',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    code: text('code').notNull().unique(),
    currency: text('currency').notNull(),
    isDefault: boolean('is_default').notNull().default(false),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('price_list_single_default_idx').on(t.isDefault).where(sql`${t.isDefault}`),
    check('price_list_currency_iso_4217', sql`${t.currency} ~ '^[A-Z]{3}$'`),
  ],
)

export const price = pgTable(
  'price',
  {
    priceListId: uuid('price_list_id')
      .notNull()
      .references(() => priceList.id, { onDelete: 'cascade' }),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => productVariant.id, { onDelete: 'cascade' }),
    amountCents: integer('amount_cents').notNull(),
    ...timestamps,
  },
  (t) => [
    primaryKey({ columns: [t.priceListId, t.variantId] }),
    check('price_amount_cents_positive', sql`${t.amountCents} >= 0`),
  ],
)

export const userPriceList = pgTable('user_price_list', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  priceListId: uuid('price_list_id')
    .notNull()
    .references(() => priceList.id, { onDelete: 'restrict' }),
  ...timestamps,
})

export const pricingSchema = { priceList, price, userPriceList }
