import { type ProductTab, productTabPath } from '@/lib/admin/product-tabs'

import { type AdminSubmit, createAdminFormBinding, readData } from './admin-form'
import { choicesOf } from './row-list'

type ProductCategoriesFormPayload = { productId: string; categoryIds: string[] }

export function backToTab(tab: ProductTab): (data: unknown, form: HTMLFormElement) => string {
  return (_data, form) => productTabPath(readData(form, 'productId'), tab, { salvato: '1' })
}

export function buildProductCategoriesPayload(form: HTMLFormElement): ProductCategoriesFormPayload {
  return { productId: readData(form, 'productId'), categoryIds: choicesOf(form) }
}

export function createProductCategoriesFormBinding(
  submit: AdminSubmit<ProductCategoriesFormPayload, unknown>,
): () => void {
  return createAdminFormBinding({
    selector: '[data-product-categories-form]',
    buildPayload: buildProductCategoriesPayload,
    submit,
    next: backToTab('categories'),
  })
}
