import { rowsHarness } from '@test/helpers/fake-rows'
import { describe, expect, it } from 'vitest'

import { getOrder, isOrderStatus, listOrders } from '@/lib/db/orders'
import { ORDER_STATUSES } from '@/lib/db/schema/orders'

const ORDER = '00000000-0000-4000-8000-0000000000aa'
const BRT = '00000000-0000-4000-8000-0000000000bb'

const WHEN = '2026-09-12T14:03:22.123Z'

const ROW = {
  id: ORDER,
  number: 12,
  status: 'shipped',
  created_at: WHEN,
  email: 'ada@example.test',
  total_cents: 6480,
  currency: 'EUR',
  carrier_id: BRT,
  carrier_name: 'BRT',
  carrier_tracking_url: null,
  tracking_code: 'BRT123',
}

const SUMMARY = {
  id: ORDER,
  number: 12,
  status: 'shipped',
  createdAt: WHEN,
  email: 'ada@example.test',
  totalCents: 6480,
  currency: 'EUR',
  carrierId: BRT,
  carrierName: 'BRT',
  carrierTrackingUrl: null,
  trackingCode: 'BRT123',
}

const SHIP_TO = {
  firstName: 'Ada',
  lastName: 'Lovelace',
  address: 'Via Roma 1',
  postalCode: '36100',
  city: 'Vicenza',
  province: 'VI',
  country: 'IT',
}

const LINES = [{ sku: 'zaino-01-nero', name: 'Zaino', quantity: 2, unitCents: 2990 }]

describe('isOrderStatus', () => {
  it('knows every status of the schema and nothing else', () => {
    for (const status of ORDER_STATUSES) expect(isOrderStatus(status)).toBe(true)
    expect(isOrderStatus('held')).toBe(false)
    expect(isOrderStatus(undefined)).toBe(false)
  })
})

describe('listOrders', () => {
  it('reads every order when no status is asked for, the newest number first', async () => {
    const { db, calls } = rowsHarness(() => [])

    await listOrders(db, null)

    expect(calls[0]?.text).not.toContain('where')
    expect(calls[0]?.text).toContain('order by "order"."number" desc')
  })

  it('keeps only the orders in the status asked for', async () => {
    const { db, calls } = rowsHarness(() => [])

    await listOrders(db, 'shipped')

    expect(calls[0]?.text).toContain('where "order"."status" = $1')
    expect(calls[0]?.params).toEqual(['shipped'])
  })

  it('reads the date as UTC text, and the carrier through a join that keeps the unshipped orders', async () => {
    const { db, calls } = rowsHarness(() => [ROW])

    expect(await listOrders(db, null)).toEqual([SUMMARY])
    expect(calls[0]?.text).toContain(`to_char("order"."created_at" at time zone 'UTC'`)
    expect(calls[0]?.text).toContain('left join "carrier" on "carrier"."id" = "order"."carrier_id"')
  })
})

describe('getOrder', () => {
  it('answers no order for an id that is not a uuid, without asking the database', async () => {
    const { db, calls } = rowsHarness(() => [ROW])

    expect(await getOrder(db, 'nuovo')).toBeNull()
    expect(calls).toHaveLength(0)
  })

  it('answers no order when none has that id', async () => {
    const { db } = rowsHarness(() => [])

    expect(await getOrder(db, ORDER)).toBeNull()
  })

  it('reads the order with its addresses, amounts and lines', async () => {
    const { db, calls } = rowsHarness(() => [
      {
        ...ROW,
        locale: 'it',
        phone: null,
        ship_to: SHIP_TO,
        bill_to: null,
        goods_cents: 5980,
        shipping_cents: 500,
        lines: LINES,
      },
    ])

    expect(await getOrder(db, ORDER)).toEqual({
      ...SUMMARY,
      locale: 'it',
      phone: null,
      shipTo: SHIP_TO,
      billTo: null,
      goodsCents: 5980,
      shippingCents: 500,
      lines: LINES,
    })
    expect(calls[0]?.text).toContain('where "order"."id" = $1')
    expect(calls[0]?.text).toContain('case when "order"."bill_country" is null then null')
  })
})
