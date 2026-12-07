import type { MeasurementEntry } from '@/lib/admin/catalog-rows'
import { isMeasurementKind } from '@/lib/db/measurement-kinds'

import { type AdminSubmit, createAdminFormBinding, readData } from './admin-form'
import { centimetresToMm } from './measurement-model'
import { backToTab } from './relation-behavior'

type MeasurementsFormPayload = { productId: string; items: MeasurementEntry[] }

export function buildMeasurementsPayload(form: HTMLFormElement): MeasurementsFormPayload {
  const items: MeasurementEntry[] = []
  for (const field of form.querySelectorAll<HTMLInputElement>('[data-measurement-kind]')) {
    const kind = readData(field, 'measurementKind')
    const value = field.value.trim()
    if (value === '' || !isMeasurementKind(kind)) continue
    const sizeId = readData(field, 'measurementSize')
    items.push({ sizeId: sizeId === '' ? null : sizeId, kind, valueMm: centimetresToMm(value) })
  }
  return { productId: readData(form, 'productId'), items }
}

export function createMeasurementsFormBinding(submit: AdminSubmit<MeasurementsFormPayload, unknown>): () => void {
  return createAdminFormBinding({
    selector: '[data-measurements-form]',
    buildPayload: buildMeasurementsPayload,
    submit,
    next: backToTab('measurements'),
  })
}
