import { ADMIN_CATEGORIES_PATH } from '@/lib/admin/paths'
import type { CategoryTranslationInput } from '@/lib/db/categories'

import { type AdminSubmit, createAdminFormBinding, fieldValue, isLocale, readData, readFrom } from './admin-form'

type Translation = Omit<CategoryTranslationInput, 'description'> & { description: string }

type CategoryFormPayload = { id: string; translations: Translation[] }

type NewCategoryFormPayload = { code: string; position: number }

const SAVED = `${ADMIN_CATEGORIES_PATH}?salvato=1`

export function buildCategoryPayload(form: HTMLFormElement): CategoryFormPayload {
  const translations: Translation[] = []
  for (const block of form.querySelectorAll<HTMLElement>('[data-locale-block]')) {
    const locale = block.dataset.locale
    const name = fieldValue(block, '[data-locale-field="name"]')
    if (!isLocale(locale) || name === '') continue
    translations.push(
      readFrom(block, {
        locale,
        name,
        description: fieldValue(block, '[data-locale-field="description"]'),
        slug: fieldValue(block, '[data-locale-field="slug"]'),
      }),
    )
  }
  return { id: readData(form, 'categoryId'), translations }
}

export function buildNewCategoryPayload(form: HTMLFormElement): NewCategoryFormPayload {
  return {
    code: fieldValue(form, '[data-category-field="code"]'),
    position: Number(fieldValue(form, '[data-category-field="position"]')),
  }
}

export function createCategoryFormBinding(submit: AdminSubmit<CategoryFormPayload, unknown>): () => void {
  return createAdminFormBinding({
    selector: '[data-category-form]',
    buildPayload: buildCategoryPayload,
    submit,
    next: () => SAVED,
  })
}

export function createNewCategoryFormBinding(submit: AdminSubmit<NewCategoryFormPayload, unknown>): () => void {
  return createAdminFormBinding({
    selector: '[data-new-category-form]',
    buildPayload: buildNewCategoryPayload,
    submit,
    next: () => SAVED,
  })
}
