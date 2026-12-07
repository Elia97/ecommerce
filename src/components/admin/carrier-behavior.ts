import { ADMIN_CARRIERS_PATH } from '@/lib/admin/paths'

import { type AdminSubmit, createAdminFormBinding, fieldValue, readData } from './admin-form'

type CarrierFields = { name: string; trackingUrl: string }

type CarrierAddPayload = CarrierFields & { code: string }

type CarrierSavePayload = CarrierFields & { id: string }

type Applied = { applied: boolean }

function carrierFields(form: HTMLFormElement): CarrierFields {
  return {
    name: fieldValue(form, '[data-carrier-field="name"]'),
    trackingUrl: fieldValue(form, '[data-carrier-field="trackingUrl"]'),
  }
}

export function buildCarrierAddPayload(form: HTMLFormElement): CarrierAddPayload {
  return { code: fieldValue(form, '[data-carrier-field="code"]'), ...carrierFields(form) }
}

export function buildCarrierSavePayload(form: HTMLFormElement): CarrierSavePayload {
  return { id: readData(form, 'carrierId'), ...carrierFields(form) }
}

function backToCarriers({ applied }: Applied): string {
  return `${ADMIN_CARRIERS_PATH}?${applied ? 'salvato' : 'conflitto'}=1`
}

function isNotFound(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'NOT_FOUND'
}

function missingAsConflict<P>(submit: AdminSubmit<P, Applied>): AdminSubmit<P, Applied> {
  return async (payload) => {
    const result = await submit(payload)
    return isNotFound(result.error) ? { data: { applied: false } } : result
  }
}

export function createCarrierAddBinding(submit: AdminSubmit<CarrierAddPayload, Applied>): () => void {
  return createAdminFormBinding({
    selector: '[data-carrier-add-form]',
    buildPayload: buildCarrierAddPayload,
    submit,
    next: backToCarriers,
  })
}

export function createCarrierSaveBinding(submit: AdminSubmit<CarrierSavePayload, Applied>): () => void {
  return createAdminFormBinding({
    selector: '[data-carrier-save-form]',
    buildPayload: buildCarrierSavePayload,
    submit: missingAsConflict(submit),
    next: backToCarriers,
  })
}
