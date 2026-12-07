import type { OrderAddress } from '@/lib/db/orders'
import type { OrderStatus } from '@/lib/db/schema/orders'
import { DEFAULT_LOCALE, localeTag } from '@/lib/site'

import { admin } from '@/i18n/admin'
import { useTranslations } from '@/i18n/translate'

const t = useTranslations(undefined, admin)

const STAFF_TAG = localeTag(DEFAULT_LOCALE)

const STAFF_TIME_ZONE = 'Europe/Rome'

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  preparing: t('admin.orders.statusPreparing'),
  shipped: t('admin.orders.statusShipped'),
  delivered: t('admin.orders.statusDelivered'),
}

const orderDate = new Intl.DateTimeFormat(STAFF_TAG, {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: STAFF_TIME_ZONE,
})

const regions = new Intl.DisplayNames([STAFF_TAG], { type: 'region', fallback: 'none' })

export function formatOrderDate(iso: string): string {
  return orderDate.format(new Date(iso))
}

export function formatOrderAmount(cents: number, currency: string): string {
  return new Intl.NumberFormat(STAFF_TAG, { style: 'currency', currency }).format(cents / 100)
}

export function addressLines(address: OrderAddress): string[] {
  return [
    `${address.firstName} ${address.lastName}`,
    address.address,
    [address.postalCode, address.city, address.province].filter(Boolean).join(' '),
    regions.of(address.country) ?? address.country,
  ]
}
