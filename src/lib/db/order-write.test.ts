import { rowsHarness } from '@test/helpers/fake-rows'
import { describe, expect, it } from 'vitest'

import { correctShipment, deliverOrder, shipOrder } from '@/lib/db/order-write'

const ORDER = '00000000-0000-4000-8000-0000000000aa'
const BRT = '00000000-0000-4000-8000-0000000000bb'
const STAFF = 'staff-1'

const SHIPMENT = { orderId: ORDER, actorId: STAFF, carrierId: BRT, trackingCode: 'BRT123' }

describe('shipOrder', () => {
  it('moves the order and records the move in one statement, so neither lands without the other', async () => {
    const { db, calls, client } = rowsHarness(() => [])

    await shipOrder(db, SHIPMENT)

    expect(calls).toHaveLength(1)
    expect(client.transaction).not.toHaveBeenCalled()
    expect(calls[0]?.text).toContain('with moved as (')
    expect(calls[0]?.text).toContain('insert into "order_transition" (order_id, from_status, to_status, actor_id)')
  })

  it('moves the order only from the status it has to be in still, writing carrier and tracking with it', async () => {
    const { db, calls } = rowsHarness(() => [])

    await shipOrder(db, SHIPMENT)

    expect(calls[0]?.text).toContain('set status = $1, carrier_id = $2, tracking_code = $3')
    expect(calls[0]?.text).toContain('where "order"."id" = $4 and "order"."status" = $5')
    expect(calls[0]?.params.slice(0, 8)).toEqual([
      'shipped',
      BRT,
      'BRT123',
      ORDER,
      'preparing',
      'preparing',
      'shipped',
      STAFF,
    ])
  })

  it('answers moved once the move is recorded', async () => {
    const { db } = rowsHarness(() => [{ moved: true }])

    expect(await shipOrder(db, SHIPMENT)).toBe('moved')
  })

  it('answers stale when the order was no longer in preparation', async () => {
    const { db } = rowsHarness(() => [{ moved: false }])

    expect(await shipOrder(db, SHIPMENT)).toBe('stale')
  })

  it('answers missing when no order has that id', async () => {
    const { db } = rowsHarness(() => [])

    expect(await shipOrder(db, SHIPMENT)).toBe('missing')
  })
})

const CORRECTION = { orderId: ORDER, carrierId: BRT, trackingCode: 'BRT456' }

describe('correctShipment', () => {
  it('writes only on a shipped order whose carrier or code differ, in one statement', async () => {
    const { db, calls } = rowsHarness(() => [])

    await correctShipment(db, CORRECTION)

    expect(calls).toHaveLength(1)
    expect(calls[0]?.text).toContain('set carrier_id = $1, tracking_code = $2')
    expect(calls[0]?.text).toContain(
      '("order"."carrier_id" is distinct from $5 or "order"."tracking_code" is distinct from $6)',
    )
    expect(calls[0]?.params).toEqual([BRT, 'BRT456', ORDER, 'shipped', BRT, 'BRT456', ORDER])
  })

  it('answers corrected when the row changes', async () => {
    const { db } = rowsHarness(() => [{ status: 'shipped', corrected: true }])

    expect(await correctShipment(db, CORRECTION)).toBe('corrected')
  })

  it('answers unchanged when the shipped order already has that carrier and code', async () => {
    const { db } = rowsHarness(() => [{ status: 'shipped', corrected: false }])

    expect(await correctShipment(db, CORRECTION)).toBe('unchanged')
  })

  it('answers stale for an order still in preparation or already delivered', async () => {
    for (const status of ['preparing', 'delivered']) {
      const { db } = rowsHarness(() => [{ status, corrected: false }])
      expect(await correctShipment(db, CORRECTION)).toBe('stale')
    }
  })

  it('answers missing when no order has that id', async () => {
    const { db } = rowsHarness(() => [])

    expect(await correctShipment(db, CORRECTION)).toBe('missing')
  })
})

describe('deliverOrder', () => {
  it('moves a shipped order to delivered without touching carrier or tracking', async () => {
    const { db, calls } = rowsHarness(() => [{ moved: true }])

    expect(await deliverOrder(db, { orderId: ORDER, actorId: STAFF })).toBe('moved')
    expect(calls[0]?.text).not.toContain('carrier_id')
    expect(calls[0]?.params.slice(0, 6)).toEqual(['delivered', ORDER, 'shipped', 'shipped', 'delivered', STAFF])
  })
})
