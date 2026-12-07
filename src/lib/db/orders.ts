import { type SQL, sql } from 'drizzle-orm'

import type { Db } from '@/lib/db/client'
import { isoUtc } from '@/lib/db/iso-time'
import { ORDER_STATUSES, type OrderStatus, order, orderLine } from '@/lib/db/schema/orders'
import { carrier } from '@/lib/db/schema/shipping'
import { isUuid } from '@/lib/db/uuid'

export type OrderSummary = {
  id: string
  number: number
  status: OrderStatus
  createdAt: string
  email: string
  totalCents: number
  currency: string
  carrierId: string | null
  carrierName: string | null
  carrierTrackingUrl: string | null
  trackingCode: string | null
}

export type OrderAddress = {
  firstName: string
  lastName: string
  address: string
  postalCode: string
  city: string
  province: string | null
  country: string
}

type OrderLineRow = { sku: string; name: string; quantity: number; unitCents: number }

export type OrderDetail = OrderSummary & {
  locale: string
  phone: string | null
  shipTo: OrderAddress
  billTo: OrderAddress | null
  goodsCents: number
  shippingCents: number
  lines: OrderLineRow[]
}

type SummaryRow = {
  id: string
  number: number
  status: OrderStatus
  created_at: string
  email: string
  total_cents: number
  currency: string
  carrier_id: string | null
  carrier_name: string | null
  carrier_tracking_url: string | null
  tracking_code: string | null
}

type DetailRow = SummaryRow & {
  locale: string
  phone: string | null
  ship_to: OrderAddress
  bill_to: OrderAddress | null
  goods_cents: number
  shipping_cents: number
  lines: OrderLineRow[]
}

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && ORDER_STATUSES.includes(value as OrderStatus)
}

const summaryColumns = sql`
  ${order.id},
  ${order.number},
  ${order.status},
  ${isoUtc(order.createdAt)} as created_at,
  ${order.email},
  ${order.totalCents} as total_cents,
  ${order.currency},
  ${order.carrierId},
  ${carrier.name} as carrier_name,
  ${carrier.trackingUrl} as carrier_tracking_url,
  ${order.trackingCode}
`

function addressJson(prefix: 'ship' | 'bill'): SQL {
  const column = (name: string) => sql.raw(`"order"."${prefix}_${name}"`)
  return sql`json_build_object(
    'firstName', ${column('first_name')}, 'lastName', ${column('last_name')}, 'address', ${column('address')},
    'postalCode', ${column('postal_code')}, 'city', ${column('city')}, 'province', ${column('province')},
    'country', ${column('country')}
  )`
}

const linesJson = sql`coalesce((
  select json_agg(json_build_object(
    'sku', ${orderLine.sku}, 'name', ${orderLine.name}, 'quantity', ${orderLine.quantity},
    'unitCents', ${orderLine.unitCents}
  ) order by ${orderLine.sku})
  from ${orderLine} where ${orderLine.orderId} = ${order.id}
), '[]'::json)`

function toSummary(row: SummaryRow): OrderSummary {
  return {
    id: row.id,
    number: row.number,
    status: row.status,
    createdAt: row.created_at,
    email: row.email,
    totalCents: row.total_cents,
    currency: row.currency,
    carrierId: row.carrier_id,
    carrierName: row.carrier_name,
    carrierTrackingUrl: row.carrier_tracking_url,
    trackingCode: row.tracking_code,
  }
}

export async function listOrders(db: Db, status: OrderStatus | null): Promise<OrderSummary[]> {
  const filter = status ? sql`where ${order.status} = ${status}` : sql.empty()
  const { rows } = await db.execute<SummaryRow>(sql`
    select ${summaryColumns}
    from ${order}
    left join ${carrier} on ${carrier.id} = ${order.carrierId}
    ${filter}
    order by ${order.number} desc
  `)
  return rows.map(toSummary)
}

export async function getOrder(db: Db, id: string): Promise<OrderDetail | null> {
  if (!isUuid(id)) return null
  const { rows } = await db.execute<DetailRow>(sql`
    select
      ${summaryColumns},
      ${order.locale}, ${order.phone},
      ${addressJson('ship')} as ship_to,
      case when ${order.billCountry} is null then null else ${addressJson('bill')} end as bill_to,
      ${order.goodsCents} as goods_cents, ${order.shippingCents} as shipping_cents,
      ${linesJson} as lines
    from ${order}
    left join ${carrier} on ${carrier.id} = ${order.carrierId}
    where ${order.id} = ${id}
  `)
  const row = rows[0]
  if (row === undefined) return null
  return {
    ...toSummary(row),
    locale: row.locale,
    phone: row.phone,
    shipTo: row.ship_to,
    billTo: row.bill_to,
    goodsCents: row.goods_cents,
    shippingCents: row.shipping_cents,
    lines: row.lines,
  }
}
