import { ADMIN_PRODUCTS_PATH } from '@/lib/admin/paths'

export const PRODUCT_TABS = ['data', 'categories', 'axes', 'measurements', 'prices'] as const

export type ProductTab = (typeof PRODUCT_TABS)[number]

export function productTab(value: string | null): ProductTab {
  return PRODUCT_TABS.find((tab) => tab === value) ?? 'data'
}

export function productTabPath(productId: string, tab: ProductTab, query: Record<string, string> = {}): string {
  const search = new URLSearchParams(tab === 'data' ? query : { scheda: tab, ...query }).toString()
  const path = `${ADMIN_PRODUCTS_PATH}/${productId}`
  return search === '' ? path : `${path}?${search}`
}
