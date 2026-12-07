import { rejectionOf } from '@test/helpers/actions'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { it as dictionary } from '@/i18n/admin/it'

import { handleCorrectOrderShipment, handleMarkOrderDelivered, handleMarkOrderShipped } from '@/actions/admin/orders'
import type { DeliveryPayload, ShipmentPayload } from '@/actions/admin/orders-input'

const mocks = vi.hoisted(() => ({
  db: { connection: 'fake' },
  getSession: vi.fn(),
  carrierExists: vi.fn(),
  shipOrder: vi.fn(),
  correctShipment: vi.fn(),
  deliverOrder: vi.fn(),
}))

vi.mock('@/lib/auth/server', () => ({ getAuth: () => ({ api: { getSession: mocks.getSession } }) }))
vi.mock('@/lib/db/client', () => ({ getDb: () => mocks.db }))
vi.mock('@/lib/db/carriers', () => ({ carrierExists: mocks.carrierExists }))
vi.mock('@/lib/db/order-write', () => ({
  shipOrder: mocks.shipOrder,
  correctShipment: mocks.correctShipment,
  deliverOrder: mocks.deliverOrder,
}))

const ORDER = '00000000-0000-4000-8000-0000000000aa'
const CARRIER = '00000000-0000-4000-8000-0000000000bb'

const STAFF = { id: 'u1', email: 'staff@example.test', name: 'Staff', role: 'staff' }

const CONTEXT = { request: new Request('https://example.test/admin/ordini') }

const SHIPMENT: ShipmentPayload = { orderId: ORDER, carrierId: CARRIER, trackingCode: 'SDA123' }

const DELIVERY: DeliveryPayload = { orderId: ORDER }

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getSession.mockResolvedValue({ user: STAFF })
  mocks.carrierExists.mockResolvedValue(true)
  mocks.shipOrder.mockResolvedValue('moved')
  mocks.correctShipment.mockResolvedValue('corrected')
  mocks.deliverOrder.mockResolvedValue('moved')
})

const shipmentHandlers = [
  ['markOrderShipped', handleMarkOrderShipped],
  ['correctOrderShipment', handleCorrectOrderShipment],
] as const

describe('markOrderShipped', () => {
  it("spedisce l'ordine a nome dello staff che lo chiede", async () => {
    await expect(handleMarkOrderShipped(SHIPMENT, CONTEXT)).resolves.toEqual({ moved: true })
    expect(mocks.carrierExists).toHaveBeenCalledWith(mocks.db, CARRIER)
    expect(mocks.shipOrder).toHaveBeenCalledWith(mocks.db, { ...SHIPMENT, actorId: STAFF.id })
  })

  it("risponde non mosso quando l'ordine aveva già lasciato la preparazione", async () => {
    mocks.shipOrder.mockResolvedValue('stale')

    await expect(handleMarkOrderShipped(SHIPMENT, CONTEXT)).resolves.toEqual({ moved: false })
  })
})

describe('correctOrderShipment', () => {
  it.each(['corrected', 'unchanged', 'stale'])("riporta l'esito della correzione (%s)", async (outcome) => {
    mocks.correctShipment.mockResolvedValue(outcome)

    await expect(handleCorrectOrderShipment(SHIPMENT, CONTEXT)).resolves.toEqual({ outcome })
    expect(mocks.correctShipment).toHaveBeenCalledWith(mocks.db, SHIPMENT)
  })
})

describe('corriere e ordine assenti nelle due azioni di spedizione', () => {
  it.each(shipmentHandlers)('%s rifiuta un corriere che non esiste, prima di scrivere', async (_name, handle) => {
    mocks.carrierExists.mockResolvedValue(false)

    const error = await rejectionOf(handle(SHIPMENT, CONTEXT))

    expect([error.code, error.message]).toEqual(['NOT_FOUND', dictionary['admin.action.carrierNotFound']])
    expect(mocks.shipOrder).not.toHaveBeenCalled()
    expect(mocks.correctShipment).not.toHaveBeenCalled()
  })

  it.each(shipmentHandlers)('%s segnala un ordine che non esiste', async (_name, handle) => {
    mocks.shipOrder.mockResolvedValue('missing')
    mocks.correctShipment.mockResolvedValue('missing')

    const error = await rejectionOf(handle(SHIPMENT, CONTEXT))

    expect([error.code, error.message]).toEqual(['NOT_FOUND', dictionary['admin.action.orderNotFound']])
  })
})

describe('markOrderDelivered', () => {
  it("consegna l'ordine a nome dello staff che lo chiede", async () => {
    await expect(handleMarkOrderDelivered(DELIVERY, CONTEXT)).resolves.toEqual({ moved: true })
    expect(mocks.deliverOrder).toHaveBeenCalledWith(mocks.db, { orderId: ORDER, actorId: STAFF.id })
  })

  it("risponde non mosso quando l'ordine non era spedito", async () => {
    mocks.deliverOrder.mockResolvedValue('stale')

    await expect(handleMarkOrderDelivered(DELIVERY, CONTEXT)).resolves.toEqual({ moved: false })
  })

  it('segnala un ordine che non esiste', async () => {
    mocks.deliverOrder.mockResolvedValue('missing')

    const error = await rejectionOf(handleMarkOrderDelivered(DELIVERY, CONTEXT))

    expect([error.code, error.message]).toEqual(['NOT_FOUND', dictionary['admin.action.orderNotFound']])
  })
})

describe('la guardia davanti agli handler degli ordini', () => {
  it.each([
    [null, 'UNAUTHORIZED'],
    [{ user: { ...STAFF, role: 'customer' } }, 'FORBIDDEN'],
  ])('ferma chi non è staff prima di ogni lettura o scrittura (%#)', async (session, code) => {
    mocks.getSession.mockResolvedValue(session)

    expect((await rejectionOf(handleMarkOrderShipped(SHIPMENT, CONTEXT))).code).toBe(code)
    expect((await rejectionOf(handleCorrectOrderShipment(SHIPMENT, CONTEXT))).code).toBe(code)
    expect((await rejectionOf(handleMarkOrderDelivered(DELIVERY, CONTEXT))).code).toBe(code)
    for (const call of [mocks.carrierExists, mocks.shipOrder, mocks.correctShipment, mocks.deliverOrder]) {
      expect(call).not.toHaveBeenCalled()
    }
  })
})
