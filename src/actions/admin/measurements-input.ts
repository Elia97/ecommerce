import { z } from 'astro/zod'

import { MEASUREMENT_KINDS } from '@/lib/db/measurement-kinds'
import { POSTGRES_INTEGER_MAX } from '@/lib/db/postgres-integer'

import { t } from '@/actions/admin/fields'

const measurement = z.object({
  sizeId: z.uuid().nullable(),
  kind: z.enum(MEASUREMENT_KINDS),
  valueMm: z.number().int().positive().max(POSTGRES_INTEGER_MAX),
})

export const measurementsSchema = z.object({
  productId: z.uuid(),
  items: z
    .array(measurement)
    .refine(
      (items) => new Set(items.map((item) => `${item.sizeId}/${item.kind}`)).size === items.length,
      t('admin.validation.oneMeasurementPerCell'),
    ),
})

export type MeasurementsPayload = z.infer<typeof measurementsSchema>
