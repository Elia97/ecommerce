import { ActionError } from 'astro:actions'

import { assertRole } from '@/lib/auth/guard'
import { createCarrier, updateCarrier } from '@/lib/db/carriers'
import { getDb } from '@/lib/db/client'

import { type AdminContext, defineAdminAction } from '@/actions/admin/boundary'
import {
  type CarrierCreatePayload,
  type CarrierUpdatePayload,
  carrierCreateSchema,
  carrierUpdateSchema,
} from '@/actions/admin/carriers-input'
import { t } from '@/actions/admin/fields'

type Applied = { applied: true }

export async function handleAddCarrier(input: CarrierCreatePayload, context: AdminContext): Promise<Applied> {
  await assertRole(context.request, ['staff'])
  if ((await createCarrier(getDb(), input)) === 'code-taken') {
    throw new ActionError({ code: 'CONFLICT', message: t('admin.action.codeTaken') })
  }
  return { applied: true }
}

export async function handleSaveCarrier(input: CarrierUpdatePayload, context: AdminContext): Promise<Applied> {
  await assertRole(context.request, ['staff'])
  const { id, ...fields } = input
  if (!(await updateCarrier(getDb(), id, fields))) {
    throw new ActionError({ code: 'NOT_FOUND', message: t('admin.action.carrierNotFound') })
  }
  return { applied: true }
}

export const addCarrier = defineAdminAction('addCarrier', {
  input: carrierCreateSchema,
  handler: handleAddCarrier,
})

export const saveCarrier = defineAdminAction('saveCarrier', {
  input: carrierUpdateSchema,
  handler: handleSaveCarrier,
})
