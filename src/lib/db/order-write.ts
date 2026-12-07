import { type SQL, sql } from 'drizzle-orm'

import type { Db } from '@/lib/db/client'
import { type OrderStatus, type OrderTransition, order, orderTransition } from '@/lib/db/schema/orders'

type ShipmentInput = { orderId: string; actorId: string; carrierId: string; trackingCode: string }

type ShipmentCorrection = Omit<ShipmentInput, 'actorId'>

type DeliveryInput = { orderId: string; actorId: string }

export type MoveOutcome = 'moved' | 'stale' | 'missing'

type CorrectionOutcome = 'corrected' | 'unchanged' | 'stale' | 'missing'

type Move = { orderId: string; actorId: string; transition: OrderTransition; set?: SQL }

const SHIP: OrderTransition = ['preparing', 'shipped']

const DELIVER: OrderTransition = ['shipped', 'delivered']

async function move(
  db: Db,
  { orderId, actorId, transition: [from, to], set = sql.empty() }: Move,
): Promise<MoveOutcome> {
  const { rows } = await db.execute<{ moved: boolean }>(sql`
    with moved as (
      update ${order} set status = ${to}${set}
      where ${order.id} = ${orderId} and ${order.status} = ${from}
      returning ${order.id}
    ),
    recorded as (
      insert into ${orderTransition} (order_id, from_status, to_status, actor_id)
      select id, ${from}, ${to}, ${actorId} from moved
      returning ${orderTransition.id}
    )
    select exists (select 1 from recorded) as moved
    from ${order}
    where ${order.id} = ${orderId}
  `)
  const row = rows[0]
  if (row === undefined) return 'missing'
  return row.moved ? 'moved' : 'stale'
}

export function shipOrder(db: Db, { orderId, actorId, carrierId, trackingCode }: ShipmentInput): Promise<MoveOutcome> {
  const set = sql`, carrier_id = ${carrierId}, tracking_code = ${trackingCode}`
  return move(db, { orderId, actorId, transition: SHIP, set })
}

export async function correctShipment(
  db: Db,
  { orderId, carrierId, trackingCode }: ShipmentCorrection,
): Promise<CorrectionOutcome> {
  const shipped: OrderStatus = SHIP[1]
  const { rows } = await db.execute<{ status: OrderStatus; corrected: boolean }>(sql`
    with corrected as (
      update ${order} set carrier_id = ${carrierId}, tracking_code = ${trackingCode}
      where ${order.id} = ${orderId} and ${order.status} = ${shipped}
        and (${order.carrierId} is distinct from ${carrierId} or ${order.trackingCode} is distinct from ${trackingCode})
      returning ${order.id}
    )
    select ${order.status}, exists (select 1 from corrected) as corrected
    from ${order}
    where ${order.id} = ${orderId}
  `)
  const row = rows[0]
  if (row === undefined) return 'missing'
  if (row.corrected) return 'corrected'
  return row.status === shipped ? 'unchanged' : 'stale'
}

export function deliverOrder(db: Db, { orderId, actorId }: DeliveryInput): Promise<MoveOutcome> {
  return move(db, { orderId, actorId, transition: DELIVER })
}
