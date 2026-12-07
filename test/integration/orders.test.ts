import { openTestDb, testDatabaseUrl } from '@test/helpers/neon-branch'
import { eq, like } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createCarrier, listCarriers } from '@/lib/db/carriers'
import { listOrderTransitions } from '@/lib/db/order-transitions'
import { correctShipment, deliverOrder, shipOrder } from '@/lib/db/order-write'
import { getOrder } from '@/lib/db/orders'
import { user } from '@/lib/db/schema/auth'
import { order } from '@/lib/db/schema/orders'
import { carrier } from '@/lib/db/schema/shipping'

const url = testDatabaseUrl()
const run = crypto.randomUUID().slice(0, 8)
const staffId = `staff-${run}`

const SALE = {
  status: 'preparing' as const,
  email: `ada-${run}@example.test`,
  locale: 'it' as const,
  shipFirstName: 'Ada',
  shipLastName: 'Lovelace',
  shipAddress: 'Via Roma 1',
  shipPostalCode: '36100',
  shipCity: 'Vicenza',
  shipCountry: 'IT',
  currency: 'EUR',
  goodsCents: 5980,
  shippingCents: 500,
  totalCents: 6480,
}

const db = openTestDb(url ?? 'postgresql://unused@localhost/unused')
let carrierId = ''

async function placeOrder(fields: Partial<typeof order.$inferInsert> = {}) {
  const [placed] = await db
    .insert(order)
    .values({ ...SALE, ...fields })
    .returning({ id: order.id })
  if (!placed) throw new Error('no order placed')
  return placed.id
}

beforeAll(async () => {
  if (!url) return
  await db.insert(user).values({ id: staffId, name: 'Staff', email: `staff-${run}@example.test` })
  await createCarrier(db, { code: `brt-${run}`, name: 'BRT', trackingUrl: null })
  carrierId = (await listCarriers(db)).find((row) => row.code === `brt-${run}`)?.id ?? ''
})

afterAll(async () => {
  if (!url) return
  await db.delete(order).where(like(order.email, `%-${run}@example.test`))
  await db.delete(carrier).where(like(carrier.code, `%-${run}`))
  await db.delete(user).where(eq(user.id, staffId))
})

describe.skipIf(!url)('the moves of an order on the test branch', () => {
  it('ships, corrects and delivers an order, recording each move with who made it', async () => {
    const orderId = await placeOrder()
    const shipment = { orderId, actorId: staffId, carrierId, trackingCode: 'BRT123' }

    expect(await shipOrder(db, shipment)).toBe('moved')
    expect(await shipOrder(db, shipment)).toBe('stale')
    expect(await correctShipment(db, { orderId, carrierId, trackingCode: 'BRT456' })).toBe('corrected')
    expect(await correctShipment(db, { orderId, carrierId, trackingCode: 'BRT456' })).toBe('unchanged')
    expect(await deliverOrder(db, { orderId, actorId: staffId })).toBe('moved')

    expect((await getOrder(db, orderId))?.trackingCode).toBe('BRT456')
    const moves = await listOrderTransitions(db, orderId)
    expect(moves.map((move) => [move.fromStatus, move.toStatus, move.actorName])).toEqual([
      ['preparing', 'shipped', 'Staff'],
      ['shipped', 'delivered', 'Staff'],
    ])
  })

  it('answers missing for an order that is not there', async () => {
    const orderId = crypto.randomUUID()

    expect(await shipOrder(db, { orderId, actorId: staffId, carrierId, trackingCode: 'X' })).toBe('missing')
    expect(await correctShipment(db, { orderId, carrierId, trackingCode: 'X' })).toBe('missing')
  })
})

describe.skipIf(!url)('the constraints of orders and carriers on the test branch', () => {
  it('refuses a shipped order without a tracking code', async () => {
    await expect(placeOrder({ status: 'shipped', carrierId, trackingCode: '  ' })).rejects.toThrow()
  })

  it('refuses amounts that do not add up to the total', async () => {
    await expect(placeOrder({ totalCents: 6000 })).rejects.toThrow()
  })

  it('refuses a billing address given only in part', async () => {
    await expect(placeOrder({ billFirstName: 'Ada' })).rejects.toThrow()
  })

  it('answers code-taken for a carrier code already in use', async () => {
    expect(await createCarrier(db, { code: `brt-${run}`, name: 'Altro', trackingUrl: null })).toBe('code-taken')
  })
})
