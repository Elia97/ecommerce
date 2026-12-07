import { rejectionOf } from '@test/helpers/actions'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { it as dictionary } from '@/i18n/admin/it'

import { handleDeletePriceList, handleMakeDefaultPriceList, handleSavePriceList } from '@/actions/admin/price-lists'

const mocks = vi.hoisted(() => ({
  db: { connection: 'fake' },
  getSession: vi.fn(),
  createPriceList: vi.fn(),
  updatePriceList: vi.fn(),
  setDefaultPriceList: vi.fn(),
  removePriceList: vi.fn(),
}))

vi.mock('@/lib/auth/server', () => ({ getAuth: () => ({ api: { getSession: mocks.getSession } }) }))
vi.mock('@/lib/db/client', () => ({ getDb: () => mocks.db }))
vi.mock('@/lib/db/price-lists', () => ({
  createPriceList: mocks.createPriceList,
  updatePriceList: mocks.updatePriceList,
  setDefaultPriceList: mocks.setDefaultPriceList,
  removePriceList: mocks.removePriceList,
}))

const LIST = '00000000-0000-4000-8000-0000000000aa'

const STAFF = { id: 'u1', email: 'staff@example.test', name: 'Staff', role: 'staff' }

const CONTEXT = { request: new Request('https://example.test/admin/listini') }

const FIELDS = { code: 'b2b-rivenditori', currency: 'CHF' }

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getSession.mockResolvedValue({ user: STAFF })
  mocks.createPriceList.mockResolvedValue('applied')
  mocks.updatePriceList.mockResolvedValue('applied')
  mocks.setDefaultPriceList.mockResolvedValue(true)
  mocks.removePriceList.mockResolvedValue(true)
})

describe('savePriceList', () => {
  it('crea un listino quando il payload non ne nomina nessuno', async () => {
    await expect(handleSavePriceList(FIELDS, CONTEXT)).resolves.toEqual({ applied: true })
    expect(mocks.createPriceList).toHaveBeenCalledWith(mocks.db, FIELDS)
    expect(mocks.updatePriceList).not.toHaveBeenCalled()
  })

  it('aggiorna il listino che il payload nomina', async () => {
    await expect(handleSavePriceList({ id: LIST, ...FIELDS }, CONTEXT)).resolves.toEqual({ applied: true })
    expect(mocks.updatePriceList).toHaveBeenCalledWith(mocks.db, LIST, FIELDS)
    expect(mocks.createPriceList).not.toHaveBeenCalled()
  })

  it("risponde non applicato quando una condizione dell'aggiornamento lo ha rifiutato", async () => {
    mocks.updatePriceList.mockResolvedValue('refused')

    await expect(handleSavePriceList({ id: LIST, ...FIELDS }, CONTEXT)).resolves.toEqual({ applied: false })
  })

  it('solleva un conflitto quando un listino nuovo prende un codice già in uso', async () => {
    mocks.createPriceList.mockResolvedValue('code-taken')

    const error = await rejectionOf(handleSavePriceList(FIELDS, CONTEXT))

    expect(error.code).toBe('CONFLICT')
    expect(error.message).toBe(dictionary['admin.action.codeTaken'])
  })

  it('solleva un conflitto quando un listino esistente prende un codice già in uso', async () => {
    mocks.updatePriceList.mockResolvedValue('code-taken')

    expect((await rejectionOf(handleSavePriceList({ id: LIST, ...FIELDS }, CONTEXT))).code).toBe('CONFLICT')
  })
})

describe('makeDefaultPriceList e deletePriceList', () => {
  it.each([true, false])('riportano se la scrittura è passata (%s)', async (applied) => {
    mocks.setDefaultPriceList.mockResolvedValue(applied)
    mocks.removePriceList.mockResolvedValue(applied)

    await expect(handleMakeDefaultPriceList({ id: LIST }, CONTEXT)).resolves.toEqual({ applied })
    await expect(handleDeletePriceList({ id: LIST }, CONTEXT)).resolves.toEqual({ applied })
    expect(mocks.setDefaultPriceList).toHaveBeenCalledWith(mocks.db, LIST)
    expect(mocks.removePriceList).toHaveBeenCalledWith(mocks.db, LIST)
  })
})

describe('la guardia davanti agli handler dei listini', () => {
  const writers = () => [mocks.createPriceList, mocks.updatePriceList, mocks.setDefaultPriceList, mocks.removePriceList]

  it.each([
    [null, 'UNAUTHORIZED'],
    [{ user: { ...STAFF, role: 'customer' } }, 'FORBIDDEN'],
  ])('ferma chi non è staff prima di ogni scrittura (%#)', async (session, code) => {
    mocks.getSession.mockResolvedValue(session)

    expect((await rejectionOf(handleSavePriceList({ id: LIST, ...FIELDS }, CONTEXT))).code).toBe(code)
    expect((await rejectionOf(handleMakeDefaultPriceList({ id: LIST }, CONTEXT))).code).toBe(code)
    expect((await rejectionOf(handleDeletePriceList({ id: LIST }, CONTEXT))).code).toBe(code)
    for (const writer of writers()) expect(writer).not.toHaveBeenCalled()
  })
})
