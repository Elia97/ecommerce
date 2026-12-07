import { productTabPath } from '@/lib/admin/product-tabs'
import type { Locale } from '@/lib/db/schema/columns'

import {
  type AdminSubmit,
  createAdminFormBinding,
  fieldChecked,
  fieldValue,
  isLocale,
  readData,
  readFrom,
} from './admin-form'
import { parseAxisCodes } from './grid-model'
import { backToTab } from './relation-behavior'

type Translation = { locale: Locale; name: string; summary: string; description: string; slug: string }

type ProductFormPayload = {
  id?: string | undefined
  code: string
  position: number
  isPublished: boolean
  translations: Translation[]
}

type AxesFormPayload = { productId: string; productCode: string; sizes: string[]; colors: string[] }

function translationOf(block: HTMLElement, locale: Locale): Translation | undefined {
  const translation = {
    locale,
    name: fieldValue(block, '[data-locale-field="name"]'),
    summary: fieldValue(block, '[data-locale-field="summary"]'),
    description: fieldValue(block, '[data-locale-field="description"]'),
    slug: fieldValue(block, '[data-locale-field="slug"]'),
  }
  const { locale: _, ...texts } = translation
  const cleared = Object.values(texts).every((text) => text === '')
  return cleared && block.dataset.saved === undefined ? undefined : readFrom(block, translation)
}

export function buildProductPayload(form: HTMLFormElement): ProductFormPayload {
  const translations: Translation[] = []
  for (const block of form.querySelectorAll<HTMLElement>('[data-locale-block]')) {
    const locale = block.dataset.locale
    if (!isLocale(locale)) continue
    const translation = translationOf(block, locale)
    if (translation) translations.push(translation)
  }
  return {
    id: form.dataset.productId,
    code: fieldValue(form, '[data-product-field="code"]'),
    position: Number(fieldValue(form, '[data-product-field="position"]')),
    isPublished: fieldChecked(form, '[data-product-field="isPublished"]'),
    translations,
  }
}

export function buildAxesPayload(form: HTMLFormElement): AxesFormPayload {
  return {
    productId: readData(form, 'productId'),
    productCode: readData(form, 'productCode'),
    sizes: parseAxisCodes(fieldValue(form, '[data-axis-field="sizes"]')),
    colors: parseAxisCodes(fieldValue(form, '[data-axis-field="colors"]')),
  }
}

export function createProductFormBinding(submit: AdminSubmit<ProductFormPayload, { id: string }>): () => void {
  return createAdminFormBinding({
    selector: '[data-product-form]',
    buildPayload: buildProductPayload,
    submit,
    next: ({ id }) => productTabPath(id, 'data', { salvato: '1' }),
  })
}

export function createAxesFormBinding(submit: AdminSubmit<AxesFormPayload, unknown>): () => void {
  return createAdminFormBinding({
    selector: '[data-axes-form]',
    buildPayload: buildAxesPayload,
    submit,
    next: backToTab('axes'),
  })
}
