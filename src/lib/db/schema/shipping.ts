import { sql } from 'drizzle-orm'
import { check, pgTable, text, uuid } from 'drizzle-orm/pg-core'

import { TRACKING_CODE_PLACEHOLDER } from '@/lib/shipping/tracking'

import { timestamps } from './columns'

const placeholderSql = sql.raw(`'${TRACKING_CODE_PLACEHOLDER}'`)

export const carrier = pgTable(
  'carrier',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    code: text('code').notNull().unique(),
    name: text('name').notNull(),
    trackingUrl: text('tracking_url'),
    ...timestamps,
  },
  (t) => [
    check(
      'carrier_tracking_url_template',
      sql`${t.trackingUrl} is null or (${t.trackingUrl} like 'https://%' and strpos(${t.trackingUrl}, ${placeholderSql}) > 0)`,
    ),
  ],
)

export const shippingSchema = { carrier }
