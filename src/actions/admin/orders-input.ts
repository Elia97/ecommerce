import { z } from 'astro/zod'

import { filled } from '@/actions/admin/fields'

export const shipmentSchema = z.object({
  orderId: z.uuid(),
  carrierId: z.uuid(),
  trackingCode: filled,
})

export const deliverySchema = z.object({ orderId: z.uuid() })

export type ShipmentPayload = z.infer<typeof shipmentSchema>
export type DeliveryPayload = z.infer<typeof deliverySchema>
