import { rejectionOf } from '@test/helpers/actions'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { it as dictionary } from '@/i18n/admin/it'

import { handleSaveProductMeasurements } from '@/actions/admin/measurements'
import type { MeasurementsPayload } from '@/actions/admin/measurements-input'

const mocks = vi.hoisted(() => ({
  db: { connection: 'fake' },
  getSession: vi.fn(),
  listMeasurementSizes: vi.fn(),
  saveMeasurements: vi.fn(),
}))

vi.mock('@/lib/auth/server', () => ({ getAuth: () => ({ api: { getSession: mocks.getSession } }) }))
vi.mock('@/lib/db/client', () => ({ getDb: () => mocks.db }))
vi.mock('@/lib/db/measurements', () => ({
  listMeasurementSizes: mocks.listMeasurementSizes,
  saveMeasurements: mocks.saveMeasurements,
}))

const PRODUCT = '00000000-0000-4000-8000-0000000000aa'
const SMALL = '00000000-0000-4000-8000-0000000000bb'
const FOREIGN = '00000000-0000-4000-8000-0000000000cc'

const STAFF = { id: 'u1', email: 'staff@example.test', name: 'Staff', role: 'staff' }

const CONTEXT = { request: new Request('https://example.test/admin/prodotti') }

const PAYLOAD: MeasurementsPayload = {
  productId: PRODUCT,
  items: [
    { sizeId: SMALL, kind: 'waist', valueMm: 1100 },
    { sizeId: null, kind: 'length', valueMm: 1450 },
  ],
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getSession.mockResolvedValue({ user: STAFF })
  mocks.listMeasurementSizes.mockResolvedValue([{ id: SMALL, code: 'S' }])
  mocks.saveMeasurements.mockResolvedValue('applied')
})

describe('saveProductMeasurements', () => {
  it('consegna le misure al prodotto, comprese quelle senza taglia', async () => {
    await expect(handleSaveProductMeasurements(PAYLOAD, CONTEXT)).resolves.toEqual({ ok: true })
    expect(mocks.listMeasurementSizes).toHaveBeenCalledWith(mocks.db, PRODUCT)
    expect(mocks.saveMeasurements).toHaveBeenCalledWith(mocks.db, PRODUCT, PAYLOAD.items)
  })

  it('rifiuta la taglia di un altro prodotto, che il database accetterebbe', async () => {
    const foreign: MeasurementsPayload = {
      productId: PRODUCT,
      items: [{ sizeId: FOREIGN, kind: 'waist', valueMm: 1200 }],
    }

    const error = await rejectionOf(handleSaveProductMeasurements(foreign, CONTEXT))

    expect(error.code).toBe('BAD_REQUEST')
    expect(error.message).toBe(dictionary['admin.action.sizeUnavailable'])
    expect(mocks.saveMeasurements).not.toHaveBeenCalled()
  })

  it('dice che il prodotto non c’è più quando è stato cancellato nel frattempo', async () => {
    mocks.saveMeasurements.mockResolvedValue('not-found')

    const error = await rejectionOf(handleSaveProductMeasurements(PAYLOAD, CONTEXT))

    expect(error.code).toBe('NOT_FOUND')
    expect(error.message).toBe(dictionary['admin.action.productNotFound'])
  })
})

describe('la guardia davanti al salvataggio delle misure', () => {
  it.each([
    [null, 'UNAUTHORIZED'],
    [{ user: { ...STAFF, role: 'customer' } }, 'FORBIDDEN'],
  ])('ferma chi non è staff prima di leggere o scrivere (%#)', async (session, code) => {
    mocks.getSession.mockResolvedValue(session)

    expect((await rejectionOf(handleSaveProductMeasurements(PAYLOAD, CONTEXT))).code).toBe(code)
    expect(mocks.listMeasurementSizes).not.toHaveBeenCalled()
    expect(mocks.saveMeasurements).not.toHaveBeenCalled()
  })
})
