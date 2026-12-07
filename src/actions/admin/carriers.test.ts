import { rejectionOf } from '@test/helpers/actions'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { it as dictionary } from '@/i18n/admin/it'

import { handleAddCarrier, handleSaveCarrier } from '@/actions/admin/carriers'

const mocks = vi.hoisted(() => ({
  db: { connection: 'fake' },
  getSession: vi.fn(),
  createCarrier: vi.fn(),
  updateCarrier: vi.fn(),
}))

vi.mock('@/lib/auth/server', () => ({ getAuth: () => ({ api: { getSession: mocks.getSession } }) }))
vi.mock('@/lib/db/client', () => ({ getDb: () => mocks.db }))
vi.mock('@/lib/db/carriers', () => ({ createCarrier: mocks.createCarrier, updateCarrier: mocks.updateCarrier }))

const CARRIER = '00000000-0000-4000-8000-0000000000bb'

const STAFF = { id: 'u1', email: 'staff@example.test', name: 'Staff', role: 'staff' }

const CONTEXT = { request: new Request('https://example.test/admin/corrieri') }

const FIELDS = { name: 'BRT', trackingUrl: 'https://corriere.example/traccia?spedizione={codice}' }

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getSession.mockResolvedValue({ user: STAFF })
  mocks.createCarrier.mockResolvedValue('applied')
  mocks.updateCarrier.mockResolvedValue(true)
})

describe('addCarrier', () => {
  it('crea il corriere', async () => {
    await expect(handleAddCarrier({ code: 'brt', ...FIELDS }, CONTEXT)).resolves.toEqual({ applied: true })
    expect(mocks.createCarrier).toHaveBeenCalledWith(mocks.db, { code: 'brt', ...FIELDS })
  })

  it('solleva un conflitto quando il codice è già di un altro corriere', async () => {
    mocks.createCarrier.mockResolvedValue('code-taken')

    const error = await rejectionOf(handleAddCarrier({ code: 'sda', ...FIELDS }, CONTEXT))

    expect(error.code).toBe('CONFLICT')
    expect(error.message).toBe(dictionary['admin.action.codeTaken'])
  })
})

describe('saveCarrier', () => {
  it("modifica il corriere che il payload nomina, senza l'id nei campi", async () => {
    await expect(handleSaveCarrier({ id: CARRIER, ...FIELDS }, CONTEXT)).resolves.toEqual({ applied: true })
    expect(mocks.updateCarrier).toHaveBeenCalledWith(mocks.db, CARRIER, FIELDS)
  })

  it('segnala un corriere che non esiste più', async () => {
    mocks.updateCarrier.mockResolvedValue(false)

    const error = await rejectionOf(handleSaveCarrier({ id: CARRIER, ...FIELDS }, CONTEXT))

    expect(error.code).toBe('NOT_FOUND')
    expect(error.message).toBe(dictionary['admin.action.carrierNotFound'])
  })
})

describe('la guardia davanti agli handler dei corrieri', () => {
  it.each([
    [null, 'UNAUTHORIZED'],
    [{ user: { ...STAFF, role: 'customer' } }, 'FORBIDDEN'],
  ])('ferma chi non è staff prima di ogni scrittura (%#)', async (session, code) => {
    mocks.getSession.mockResolvedValue(session)

    expect((await rejectionOf(handleAddCarrier({ code: 'brt', ...FIELDS }, CONTEXT))).code).toBe(code)
    expect((await rejectionOf(handleSaveCarrier({ id: CARRIER, ...FIELDS }, CONTEXT))).code).toBe(code)
    expect(mocks.createCarrier).not.toHaveBeenCalled()
    expect(mocks.updateCarrier).not.toHaveBeenCalled()
  })
})
