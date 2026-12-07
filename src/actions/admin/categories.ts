import { ActionError } from 'astro:actions'

import { assertRole } from '@/lib/auth/guard'
import { createCategory, saveCategoryTranslations } from '@/lib/db/categories'
import { saveCategoryLinks } from '@/lib/db/category-links'
import { getDb } from '@/lib/db/client'

import { type AdminContext, defineAdminAction } from '@/actions/admin/boundary'
import {
  type CategoryPayload,
  categorySchema,
  type NewCategoryPayload,
  newCategorySchema,
  type ProductCategoriesPayload,
  productCategoriesSchema,
} from '@/actions/admin/categories-input'
import { t } from '@/actions/admin/fields'

export async function handleCreateCategory(input: NewCategoryPayload, context: AdminContext): Promise<{ id: string }> {
  await assertRole(context.request, ['staff'])
  const id = await createCategory(getDb(), input.code, input.position)
  if (id === null) throw new ActionError({ code: 'CONFLICT', message: t('admin.action.codeTaken') })
  return { id }
}

export async function handleSaveCategory(input: CategoryPayload, context: AdminContext): Promise<{ ok: true }> {
  await assertRole(context.request, ['staff'])
  const saved = await saveCategoryTranslations(getDb(), input.id, input.translations)
  if (saved === 'not-found') throw new ActionError({ code: 'NOT_FOUND', message: t('admin.action.categoryNotFound') })
  if (saved === 'slug-taken') throw new ActionError({ code: 'CONFLICT', message: t('admin.action.slugTaken') })
  return { ok: true }
}

export async function handleSaveProductCategories(
  input: ProductCategoriesPayload,
  context: AdminContext,
): Promise<{ ok: true }> {
  await assertRole(context.request, ['staff'])
  if ((await saveCategoryLinks(getDb(), input.productId, input.categoryIds)) === 'not-found') {
    throw new ActionError({ code: 'NOT_FOUND', message: t('admin.action.stale') })
  }
  return { ok: true }
}

export const createCategoryAction = defineAdminAction('createCategory', {
  input: newCategorySchema,
  handler: handleCreateCategory,
})

export const saveCategory = defineAdminAction('saveCategory', {
  input: categorySchema,
  handler: handleSaveCategory,
})

export const saveProductCategories = defineAdminAction('saveProductCategories', {
  input: productCategoriesSchema,
  handler: handleSaveProductCategories,
})
