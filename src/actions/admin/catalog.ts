import { ActionError } from 'astro:actions'

import { assertRole } from '@/lib/auth/guard'
import { getDb } from '@/lib/db/client'
import { saveGrid } from '@/lib/db/grid-write'
import { ensureColors, ensureSizes } from '@/lib/db/palette'
import { createProduct, updateProduct } from '@/lib/db/products'
import { syncGrid } from '@/lib/db/variants'

import { type AdminContext, defineAdminAction } from '@/actions/admin/boundary'
import {
  type GridAxesPayload,
  type GridPayload,
  gridAxesSchema,
  gridSchema,
  type ProductPayload,
  productSchema,
} from '@/actions/admin/catalog-input'
import { t } from '@/actions/admin/fields'

export async function handleSaveProduct(input: ProductPayload, context: AdminContext): Promise<{ id: string }> {
  await assertRole(context.request, ['staff'])
  const { id, ...product } = input
  const db = getDb()
  if (!id) return { id: await createProduct(db, product) }
  if (!(await updateProduct(db, id, product))) {
    throw new ActionError({ code: 'NOT_FOUND', message: t('admin.action.productNotFound') })
  }
  return { id }
}

export async function handleSyncProductGrid(
  input: GridAxesPayload,
  context: AdminContext,
): Promise<{ created: number }> {
  await assertRole(context.request, ['staff'])
  const db = getDb()
  const [sizes, colors] = await Promise.all([ensureSizes(db, input.sizes), ensureColors(db, input.colors)])
  const created = await syncGrid(db, { productId: input.productId, productCode: input.productCode, sizes, colors })
  return { created }
}

export async function handleSaveProductGrid(input: GridPayload, context: AdminContext): Promise<{ ok: true }> {
  await assertRole(context.request, ['staff'])
  await saveGrid(getDb(), input.priceListId, input.edits)
  return { ok: true }
}

export const saveProduct = defineAdminAction('saveProduct', {
  input: productSchema,
  handler: handleSaveProduct,
})

export const syncProductGrid = defineAdminAction('syncProductGrid', {
  input: gridAxesSchema,
  handler: handleSyncProductGrid,
})

export const saveProductGrid = defineAdminAction('saveProductGrid', {
  input: gridSchema,
  handler: handleSaveProductGrid,
})
