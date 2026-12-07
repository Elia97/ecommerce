import { sql } from 'drizzle-orm'

import type { Db } from '@/lib/db/client'
import { isoUtc } from '@/lib/db/iso-time'
import { user } from '@/lib/db/schema/auth'
import { type OrderStatus, orderTransition } from '@/lib/db/schema/orders'

export type TransitionRecord = {
  fromStatus: OrderStatus
  toStatus: OrderStatus
  createdAt: string
  actorName: string | null
  actorEmail: string | null
}

type TransitionRow = {
  from_status: OrderStatus
  to_status: OrderStatus
  created_at: string
  actor_name: string | null
  actor_email: string | null
}

export async function listOrderTransitions(db: Db, orderId: string): Promise<TransitionRecord[]> {
  const { rows } = await db.execute<TransitionRow>(sql`
    select
      ${orderTransition.fromStatus},
      ${orderTransition.toStatus},
      ${isoUtc(orderTransition.createdAt)} as created_at,
      ${user.name} as actor_name,
      ${user.email} as actor_email
    from ${orderTransition}
    left join ${user} on ${user.id} = ${orderTransition.actorId}
    where ${orderTransition.orderId} = ${orderId}
    order by ${orderTransition.createdAt}
  `)
  return rows.map((row) => ({
    fromStatus: row.from_status,
    toStatus: row.to_status,
    createdAt: row.created_at,
    actorName: row.actor_name,
    actorEmail: row.actor_email,
  }))
}
