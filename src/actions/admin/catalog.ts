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

const REFUSALS = {
  'code-taken': ['CONFLICT', 'admin.action.codeTaken'],
  'slug-taken': ['CONFLICT', 'admin.action.productSlugTaken'],
  'sku-taken': ['CONFLICT', 'admin.action.skuTaken'],
  'not-found': ['NOT_FOUND', 'admin.action.productNotFound'],
} as const

function refuse(outcome: keyof typeof REFUSALS, message: Parameters<typeof t>[0] = REFUSALS[outcome][1]): never {
  throw new ActionError({ code: REFUSALS[outcome][0], message: t(message) })
}

export async function handleSaveProduct(input: ProductPayload, context: AdminContext): Promise<{ id: string }> {
  await assertRole(context.request, ['staff'])
  const { id, ...product } = input
  const db = getDb()
  if (!id) {
    const created = await createProduct(db, product)
    return typeof created === 'object' ? created : refuse(created)
  }
  const updated = await updateProduct(db, id, product)
  return updated === 'applied' ? { id } : refuse(updated)
}

export async function handleSyncProductGrid(
  input: GridAxesPayload,
  context: AdminContext,
): Promise<{ created: number }> {
  await assertRole(context.request, ['staff'])
  const db = getDb()
  const [sizes, colors] = await Promise.all([ensureSizes(db, input.sizes), ensureColors(db, input.colors)])
  const synced = await syncGrid(db, { productId: input.productId, sizes, colors })
  return typeof synced === 'object' ? synced : refuse(synced)
}

export async function handleSaveProductGrid(input: GridPayload, context: AdminContext): Promise<{ ok: true }> {
  await assertRole(context.request, ['staff'])
  const saved = await saveGrid(getDb(), input.priceListId, input.edits)
  if (saved === 'applied') return { ok: true }
  return saved === 'not-found' ? refuse(saved, 'admin.action.stale') : refuse(saved)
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
