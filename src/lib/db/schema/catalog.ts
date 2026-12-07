import { boolean, integer, pgTable, primaryKey, text, unique, uuid } from 'drizzle-orm/pg-core'

import { type Locale, timestamps } from './columns'

export const category = pgTable('category', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: text('code').notNull().unique(),
  position: integer('position').notNull().default(0),
  ...timestamps,
})

export const product = pgTable('product', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: text('code').notNull().unique(),
  position: integer('position').notNull().default(0),
  isPublished: boolean('is_published').notNull().default(false),
  ...timestamps,
})

export const productTranslation = pgTable(
  'product_translation',
  {
    productId: uuid('product_id')
      .notNull()
      .references(() => product.id, { onDelete: 'cascade' }),
    locale: text('locale').$type<Locale>().notNull(),
    name: text('name').notNull(),
    summary: text('summary'),
    description: text('description'),
    slug: text('slug').notNull(),
  },
  (t) => [primaryKey({ columns: [t.productId, t.locale] }), unique().on(t.locale, t.slug)],
)

export const size = pgTable('size', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: text('code').notNull().unique(),
  position: integer('position').notNull().default(0),
})

export const color = pgTable('color', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: text('code').notNull().unique(),
  hex: text('hex'),
  position: integer('position').notNull().default(0),
})

export const colorTranslation = pgTable(
  'color_translation',
  {
    colorId: uuid('color_id')
      .notNull()
      .references(() => color.id, { onDelete: 'cascade' }),
    locale: text('locale').$type<Locale>().notNull(),
    name: text('name').notNull(),
  },
  (t) => [primaryKey({ columns: [t.colorId, t.locale] })],
)

export const productVariant = pgTable(
  'product_variant',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    productId: uuid('product_id')
      .notNull()
      .references(() => product.id, { onDelete: 'cascade' }),
    sizeId: uuid('size_id').references(() => size.id, { onDelete: 'restrict' }),
    colorId: uuid('color_id').references(() => color.id, { onDelete: 'restrict' }),
    sku: text('sku').notNull().unique(),
    position: integer('position').notNull().default(0),
    ...timestamps,
  },
  (t) => [unique().on(t.productId, t.sizeId, t.colorId).nullsNotDistinct()],
)

export const catalogSchema = {
  category,
  product,
  productTranslation,
  size,
  color,
  colorTranslation,
  productVariant,
}
