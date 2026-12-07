import { ActionError } from 'astro:actions'

import { assertRole } from '@/lib/auth/guard'
import { getDb } from '@/lib/db/client'
import { createPriceList, removePriceList, setDefaultPriceList, updatePriceList } from '@/lib/db/price-lists'

import { type AdminContext, defineAdminAction } from '@/actions/admin/boundary'
import { t } from '@/actions/admin/fields'
import {
  type PriceListPayload,
  type PriceListRefPayload,
  priceListRefSchema,
  priceListSchema,
} from '@/actions/admin/price-lists-input'

type Applied = { applied: boolean }

export async function handleSavePriceList(input: PriceListPayload, context: AdminContext): Promise<Applied> {
  await assertRole(context.request, ['staff'])
  const { id, ...fields } = input
  const db = getDb()
  const written = await (id ? updatePriceList(db, id, fields) : createPriceList(db, fields))
  if (written === 'code-taken') {
    throw new ActionError({ code: 'CONFLICT', message: t('admin.action.codeTaken') })
  }
  return { applied: written === 'applied' }
}

export async function handleMakeDefaultPriceList(input: PriceListRefPayload, context: AdminContext): Promise<Applied> {
  await assertRole(context.request, ['staff'])
  return { applied: await setDefaultPriceList(getDb(), input.id) }
}

export async function handleDeletePriceList(input: PriceListRefPayload, context: AdminContext): Promise<Applied> {
  await assertRole(context.request, ['staff'])
  return { applied: await removePriceList(getDb(), input.id) }
}

export const savePriceList = defineAdminAction('savePriceList', {
  input: priceListSchema,
  handler: handleSavePriceList,
})

export const makeDefaultPriceList = defineAdminAction('makeDefaultPriceList', {
  input: priceListRefSchema,
  handler: handleMakeDefaultPriceList,
})

export const deletePriceList = defineAdminAction('deletePriceList', {
  input: priceListRefSchema,
  handler: handleDeletePriceList,
})
