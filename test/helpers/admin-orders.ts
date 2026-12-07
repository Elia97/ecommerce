import type { CarrierRow } from '@/lib/db/carriers'
import type { OrderAddress, OrderDetail } from '@/lib/db/orders'

export const CARRIERS: CarrierRow[] = [
  { id: 'c1', code: 'sda', name: 'SDA', trackingUrl: null },
  { id: 'c2', code: 'brt', name: 'BRT', trackingUrl: 'https://brt.example/t?c={codice}' },
]

export const SHIP_TO: OrderAddress = {
  firstName: 'Ada',
  lastName: 'Lovelace',
  address: 'Via Roma 1',
  postalCode: '20100',
  city: 'Milano',
  province: 'MI',
  country: 'IT',
}

export const PREPARING: OrderDetail = {
  id: 'o1',
  number: 1042,
  status: 'preparing',
  createdAt: '2026-09-12T14:03:22.000Z',
  email: 'ada@example.test',
  totalCents: 12_290,
  currency: 'EUR',
  carrierId: null,
  carrierName: null,
  carrierTrackingUrl: null,
  trackingCode: null,
  locale: 'it',
  phone: '+39 02 1234567',
  shipTo: SHIP_TO,
  billTo: null,
  goodsCents: 11_300,
  shippingCents: 990,
  lines: [{ sku: 'OG-1-M', name: 'Giacca', quantity: 2, unitCents: 5_650 }],
}

export const SHIPPED: OrderDetail = {
  ...PREPARING,
  status: 'shipped',
  carrierId: 'c2',
  carrierName: 'BRT',
  trackingCode: 'BRT 9',
}

export const words = (text: string | null | undefined) => text?.replace(/\s+/g, ' ').trim()
