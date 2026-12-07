import { index, integer, pgTable, primaryKey, text, unique, uuid } from 'drizzle-orm/pg-core'

import { category, product } from './catalog'
import type { Locale } from './columns'

export const categoryTranslation = pgTable(
  'category_translation',
  {
    categoryId: uuid('category_id')
      .notNull()
      .references(() => category.id, { onDelete: 'cascade' }),
    locale: text('locale').$type<Locale>().notNull(),
    name: text('name').notNull(),
    description: text('description'),
    slug: text('slug').notNull(),
  },
  (t) => [primaryKey({ columns: [t.categoryId, t.locale] }), unique().on(t.locale, t.slug)],
)

export const productCategory = pgTable(
  'product_category',
  {
    productId: uuid('product_id')
      .notNull()
      .references(() => product.id, { onDelete: 'cascade' }),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => category.id, { onDelete: 'cascade' }),
    position: integer('position').notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.productId, t.categoryId] }),
    index('product_category_category_idx').on(t.categoryId),
  ],
)

export const taxonomySchema = { categoryTranslation, productCategory }
