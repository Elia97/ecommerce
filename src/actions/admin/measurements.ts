import { ActionError } from 'astro:actions'

import { assertRole } from '@/lib/auth/guard'
import { getDb } from '@/lib/db/client'
import { listMeasurementSizes, saveMeasurements } from '@/lib/db/measurements'

import { type AdminContext, defineAdminAction } from '@/actions/admin/boundary'
import { t } from '@/actions/admin/fields'
import { type MeasurementsPayload, measurementsSchema } from '@/actions/admin/measurements-input'

// `product_measurement.size_id` punta alla tavolozza globale (src/lib/db/schema/measurement.ts):
// il database accetta la misura di una taglia che il prodotto non ha.
export async function handleSaveProductMeasurements(
  input: MeasurementsPayload,
  context: AdminContext,
): Promise<{ ok: true }> {
  await assertRole(context.request, ['staff'])
  const db = getDb()
  const allowed = new Set((await listMeasurementSizes(db, input.productId)).map((row) => row.id))
  if (input.items.some((item) => item.sizeId !== null && !allowed.has(item.sizeId))) {
    throw new ActionError({ code: 'BAD_REQUEST', message: t('admin.action.sizeUnavailable') })
  }
  if ((await saveMeasurements(db, input.productId, input.items)) === 'not-found') {
    throw new ActionError({ code: 'NOT_FOUND', message: t('admin.action.productNotFound') })
  }
  return { ok: true }
}

export const saveProductMeasurements = defineAdminAction('saveProductMeasurements', {
  input: measurementsSchema,
  handler: handleSaveProductMeasurements,
})
