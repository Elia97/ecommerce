import { sql } from 'drizzle-orm'
import { check, integer, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core'

import { MEASUREMENT_KINDS, type MeasurementKind } from '@/lib/db/measurement-kinds'

import { product, size } from './catalog'

const knownKindsSql = sql.raw(MEASUREMENT_KINDS.map((kind) => `'${kind}'`).join(', '))

export const productMeasurement = pgTable(
  'product_measurement',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    productId: uuid('product_id')
      .notNull()
      .references(() => product.id, { onDelete: 'cascade' }),
    sizeId: uuid('size_id').references(() => size.id, { onDelete: 'restrict' }),
    kind: text('kind').$type<MeasurementKind>().notNull(),
    valueMm: integer('value_mm').notNull(),
    position: integer('position').notNull().default(0),
  },
  (t) => [
    unique().on(t.productId, t.sizeId, t.kind).nullsNotDistinct(),
    check('product_measurement_value_positive', sql`${t.valueMm} > 0`),
    check('product_measurement_kind_known', sql`${t.kind} in (${knownKindsSql})`),
  ],
)

export const measurementSchema = { productMeasurement }
