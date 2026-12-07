import { z } from 'astro/zod'

import { isTrackingTemplate, TRACKING_CODE_PLACEHOLDER } from '@/lib/shipping/tracking'

import { code, filled, t } from '@/actions/admin/fields'

const trackingUrl = z
  .string()
  .trim()
  .transform((value) => value || null)
  .refine(
    (value) => value === null || isTrackingTemplate(value),
    t('admin.validation.trackingUrl').replace('{placeholder}', () => TRACKING_CODE_PLACEHOLDER),
  )

export const carrierCreateSchema = z.object({ code, name: filled, trackingUrl })

export const carrierUpdateSchema = z.object({ id: z.uuid(), name: filled, trackingUrl })

export type CarrierCreatePayload = z.infer<typeof carrierCreateSchema>
export type CarrierUpdatePayload = z.infer<typeof carrierUpdateSchema>
