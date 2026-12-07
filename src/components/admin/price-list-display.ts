import type { PriceListRow, PriceListUsage } from '@/lib/admin/catalog-rows'

import { admin } from '@/i18n/admin'
import { useTranslations } from '@/i18n/translate'

export type PriceListEntry = PriceListRow & Omit<PriceListUsage, 'id'>

const t = useTranslations(undefined, admin)

type Key = Parameters<typeof t>[0]

const NO_USAGE = { prices: 0, assignments: 0 }

export function withUsage(lists: readonly PriceListRow[], usage: readonly PriceListUsage[]): PriceListEntry[] {
  const byId = new Map(usage.map(({ id, prices, assignments }) => [id, { prices, assignments }]))
  return lists.map((list) => ({ ...list, ...(byId.get(list.id) ?? NO_USAGE) }))
}

export function plural(count: number, one: Key, many: Key): string {
  return t(count === 1 ? one : many).replace('{count}', String(count))
}

export function currencyLocked(list: PriceListEntry | undefined): boolean {
  return (list?.prices ?? 0) > 0
}

export function deletionBlocker(list: PriceListEntry, total: number): string | null {
  if (list.prices > 0) {
    const prices = plural(list.prices, 'admin.priceLists.pricesOne', 'admin.priceLists.pricesMany')
    return t('admin.priceLists.blockedByPrices').replace('{prices}', prices)
  }
  if (list.assignments > 0) {
    const customers = plural(list.assignments, 'admin.priceLists.customersOne', 'admin.priceLists.customersMany')
    return t('admin.priceLists.blockedByCustomers').replace('{customers}', customers)
  }
  if (list.isDefault && total > 1) return t('admin.priceLists.blockedByDefault')
  return null
}

export function lacksDefault(lists: readonly PriceListRow[]): boolean {
  return lists.length > 0 && !lists.some((list) => list.isDefault)
}
