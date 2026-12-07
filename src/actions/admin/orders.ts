import { ActionError } from 'astro:actions'

import { assertRole } from '@/lib/auth/guard'
import { carrierExists } from '@/lib/db/carriers'
import { type Db, getDb } from '@/lib/db/client'
import { correctShipment, deliverOrder, type MoveOutcome, shipOrder } from '@/lib/db/order-write'

import { type AdminContext, defineAdminAction } from '@/actions/admin/boundary'
import { t } from '@/actions/admin/fields'
import {
  type DeliveryPayload,
  deliverySchema,
  type ShipmentPayload,
  shipmentSchema,
} from '@/actions/admin/orders-input'

type Moved = { moved: boolean }

function orderNotFound(): never {
  throw new ActionError({ code: 'NOT_FOUND', message: t('admin.action.orderNotFound') })
}

async function requireCarrier(db: Db, carrierId: string): Promise<void> {
  if (!(await carrierExists(db, carrierId))) {
    throw new ActionError({ code: 'NOT_FOUND', message: t('admin.action.carrierNotFound') })
  }
}

function movedBy(outcome: MoveOutcome): Moved {
  if (outcome === 'missing') orderNotFound()
  return { moved: outcome === 'moved' }
}

export async function handleMarkOrderShipped(input: ShipmentPayload, context: AdminContext): Promise<Moved> {
  const staff = await assertRole(context.request, ['staff'])
  const db = getDb()
  await requireCarrier(db, input.carrierId)
  return movedBy(await shipOrder(db, { ...input, actorId: staff.id }))
}

export async function handleCorrectOrderShipment(
  input: ShipmentPayload,
  context: AdminContext,
): Promise<{ outcome: 'corrected' | 'unchanged' | 'stale' }> {
  await assertRole(context.request, ['staff'])
  const db = getDb()
  await requireCarrier(db, input.carrierId)
  const outcome = await correctShipment(db, input)
  if (outcome === 'missing') orderNotFound()
  return { outcome }
}

export async function handleMarkOrderDelivered(input: DeliveryPayload, context: AdminContext): Promise<Moved> {
  const staff = await assertRole(context.request, ['staff'])
  return movedBy(await deliverOrder(getDb(), { orderId: input.orderId, actorId: staff.id }))
}

export const markOrderShipped = defineAdminAction('markOrderShipped', {
  input: shipmentSchema,
  handler: handleMarkOrderShipped,
})

export const correctOrderShipment = defineAdminAction('correctOrderShipment', {
  input: shipmentSchema,
  handler: handleCorrectOrderShipment,
})

export const markOrderDelivered = defineAdminAction('markOrderDelivered', {
  input: deliverySchema,
  handler: handleMarkOrderDelivered,
})
