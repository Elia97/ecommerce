import { ADMIN_ORDERS_PATH } from '@/lib/admin/paths'

import { type AdminSubmit, createAdminFormBinding, fieldValue, readData } from './admin-form'

type ShipmentFormPayload = { orderId: string; carrierId: string; trackingCode: string }

type DeliveryFormPayload = { orderId: string }

type MoveAnswer = { moved: boolean }

type CorrectionAnswer = { outcome: 'corrected' | 'unchanged' | 'stale' }

const CORRECTION_NOTICE = { corrected: 'salvato', unchanged: 'invariato', stale: 'conflitto' } as const

export function buildShipmentPayload(form: HTMLFormElement): ShipmentFormPayload {
  return {
    orderId: readData(form, 'orderId'),
    carrierId: fieldValue(form, '[data-shipment-field="carrierId"]'),
    trackingCode: fieldValue(form, '[data-shipment-field="trackingCode"]'),
  }
}

export function buildDeliveryPayload(form: HTMLFormElement): DeliveryFormPayload {
  return { orderId: readData(form, 'orderId') }
}

function orderNotice(form: HTMLFormElement, notice: string): string {
  return `${ADMIN_ORDERS_PATH}/${readData(form, 'orderId')}?${notice}=1`
}

function backToOrder({ moved }: MoveAnswer, form: HTMLFormElement): string {
  return orderNotice(form, moved ? 'salvato' : 'conflitto')
}

export function createShipmentFormBinding(submit: AdminSubmit<ShipmentFormPayload, MoveAnswer>): () => void {
  return createAdminFormBinding({
    selector: '[data-shipment-form]',
    buildPayload: buildShipmentPayload,
    submit,
    next: backToOrder,
  })
}

export function createShipmentCorrectionBinding(
  submit: AdminSubmit<ShipmentFormPayload, CorrectionAnswer>,
): () => void {
  return createAdminFormBinding({
    selector: '[data-shipment-correction-form]',
    buildPayload: buildShipmentPayload,
    submit,
    next: ({ outcome }, form) => orderNotice(form, CORRECTION_NOTICE[outcome]),
  })
}

export function createDeliveryFormBinding(submit: AdminSubmit<DeliveryFormPayload, MoveAnswer>): () => void {
  return createAdminFormBinding({
    selector: '[data-delivery-form]',
    buildPayload: buildDeliveryPayload,
    submit,
    next: backToOrder,
  })
}
