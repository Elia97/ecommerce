import { ADMIN_PRICE_LISTS_PATH } from '@/lib/admin/paths'

import { type AdminSubmit, createAdminFormBinding, fieldValue, readData } from './admin-form'

type PriceListFormPayload = { id?: string | undefined; code: string; currency: string }

type PriceListRefPayload = { id: string }

type Applied = { applied: boolean }

type RefSubmit = AdminSubmit<PriceListRefPayload, Applied>

export function buildPriceListPayload(form: HTMLFormElement): PriceListFormPayload {
  return {
    id: form.dataset.priceListId,
    code: fieldValue(form, '[data-price-list-field="code"]'),
    currency: fieldValue(form, '[data-price-list-field="currency"]'),
  }
}

function buildPriceListRefPayload(form: HTMLFormElement): PriceListRefPayload {
  return { id: readData(form, 'priceListId') }
}

function backToLists({ applied }: Applied): string {
  return `${ADMIN_PRICE_LISTS_PATH}?${applied ? 'salvato' : 'conflitto'}=1`
}

export function createPriceListFormBinding(submit: AdminSubmit<PriceListFormPayload, Applied>): () => void {
  return createAdminFormBinding({
    selector: '[data-price-list-form]',
    buildPayload: buildPriceListPayload,
    submit,
    next: backToLists,
  })
}

function createRefBinding(selector: string, submit: RefSubmit): () => void {
  return createAdminFormBinding({ selector, buildPayload: buildPriceListRefPayload, submit, next: backToLists })
}

export function createDefaultPriceListBinding(submit: RefSubmit): () => void {
  return createRefBinding('[data-default-price-list-form]', submit)
}

export function createDeletePriceListBinding(submit: RefSubmit): () => void {
  return createRefBinding('[data-delete-price-list-form]', submit)
}
