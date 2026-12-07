import { sql } from 'drizzle-orm'
import { check, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'

import { user } from './auth'
import { productVariant } from './catalog'
import type { Locale } from './columns'
import { carrier } from './shipping'

export const ORDER_STATUSES = ['preparing', 'shipped', 'delivered'] as const

export type OrderStatus = (typeof ORDER_STATUSES)[number]

export const ORDER_TRANSITIONS = [
  ['preparing', 'shipped'],
  ['shipped', 'delivered'],
] as const satisfies readonly (readonly [OrderStatus, OrderStatus])[]

export type OrderTransition = (typeof ORDER_TRANSITIONS)[number]

const WITHOUT_SHIPMENT: readonly OrderStatus[] = ['preparing']

function literal(value: string): string {
  return `'${value}'`
}

const knownStatusesSql = sql.raw(ORDER_STATUSES.map(literal).join(', '))
const allowedTransitionsSql = sql.raw(
  ORDER_TRANSITIONS.map(([from, to]) => `(${literal(from)}, ${literal(to)})`).join(', '),
)
const withoutShipmentSql = sql.raw(WITHOUT_SHIPMENT.map(literal).join(', '))

export const order = pgTable(
  'order',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    number: integer('number').generatedAlwaysAsIdentity().unique(),
    status: text('status').$type<OrderStatus>().notNull(),
    carrierId: uuid('carrier_id').references(() => carrier.id, { onDelete: 'restrict' }),
    trackingCode: text('tracking_code'),
    email: text('email').notNull(),
    locale: text('locale').$type<Locale>().notNull(),
    phone: text('phone'),
    shipFirstName: text('ship_first_name').notNull(),
    shipLastName: text('ship_last_name').notNull(),
    shipAddress: text('ship_address').notNull(),
    shipPostalCode: text('ship_postal_code').notNull(),
    shipCity: text('ship_city').notNull(),
    shipProvince: text('ship_province'),
    shipCountry: text('ship_country').notNull(),
    billFirstName: text('bill_first_name'),
    billLastName: text('bill_last_name'),
    billAddress: text('bill_address'),
    billPostalCode: text('bill_postal_code'),
    billCity: text('bill_city'),
    billProvince: text('bill_province'),
    billCountry: text('bill_country'),
    currency: text('currency').notNull(),
    goodsCents: integer('goods_cents').notNull(),
    shippingCents: integer('shipping_cents').notNull(),
    totalCents: integer('total_cents').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('order_status_number_idx').on(t.status, t.number),
    index('order_email_lower_idx').on(sql`lower(${t.email})`),
    check('order_currency_iso_4217', sql`${t.currency} ~ '^[A-Z]{3}$'`),
    check('order_ship_country_iso_3166', sql`${t.shipCountry} ~ '^[A-Z]{2}$'`),
    check('order_amounts_positive', sql`${t.goodsCents} >= 0 and ${t.shippingCents} >= 0`),
    check('order_amounts_add_up', sql`${t.goodsCents} + ${t.shippingCents} = ${t.totalCents}`),
    check(
      'order_billing_all_or_none',
      sql`(${t.billFirstName} is null) = (${t.billCountry} is null) and (${t.billLastName} is null) = (${t.billCountry} is null) and (${t.billAddress} is null) = (${t.billCountry} is null) and (${t.billPostalCode} is null) = (${t.billCountry} is null) and (${t.billCity} is null) = (${t.billCountry} is null)`,
    ),
    check('order_status_known', sql`${t.status} in (${knownStatusesSql})`),
    check(
      'order_shipment_complete',
      sql`${t.status} in (${withoutShipmentSql}) or (${t.carrierId} is not null and ${t.trackingCode} is not null and btrim(${t.trackingCode}) <> '')`,
    ),
  ],
)

export const orderTransition = pgTable(
  'order_transition',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => order.id, { onDelete: 'cascade' }),
    fromStatus: text('from_status').$type<OrderStatus>().notNull(),
    toStatus: text('to_status').$type<OrderStatus>().notNull(),
    actorId: text('actor_id').references(() => user.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('order_transition_order_created_idx').on(t.orderId, t.createdAt),
    check('order_transition_allowed', sql`(${t.fromStatus}, ${t.toStatus}) in (${allowedTransitionsSql})`),
  ],
)

export const orderLine = pgTable(
  'order_line',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => order.id, { onDelete: 'cascade' }),
    variantId: uuid('variant_id').references(() => productVariant.id, { onDelete: 'set null' }),
    sku: text('sku').notNull(),
    name: text('name').notNull(),
    quantity: integer('quantity').notNull(),
    unitCents: integer('unit_cents').notNull(),
  },
  (t) => [
    index('order_line_order_idx').on(t.orderId),
    check('order_line_quantity_positive', sql`${t.quantity} > 0`),
    check('order_line_unit_positive', sql`${t.unitCents} >= 0`),
  ],
)

export const ordersSchema = { order, orderTransition, orderLine }
