import { rejectionOf } from '@test/helpers/actions'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { it as dictionary } from '@/i18n/admin/it'

import { handleSaveProduct, handleSaveProductGrid, handleSyncProductGrid } from '@/actions/admin/catalog'
import type { GridAxesPayload, GridPayload, ProductPayload } from '@/actions/admin/catalog-input'

const mocks = vi.hoisted(() => ({
  db: { connection: 'fake' },
  getSession: vi.fn(),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  ensureSizes: vi.fn(),
  ensureColors: vi.fn(),
  syncGrid: vi.fn(),
  saveGrid: vi.fn(),
}))

vi.mock('@/lib/auth/server', () => ({ getAuth: () => ({ api: { getSession: mocks.getSession } }) }))
vi.mock('@/lib/db/client', () => ({ getDb: () => mocks.db }))
vi.mock('@/lib/db/products', () => ({ createProduct: mocks.createProduct, updateProduct: mocks.updateProduct }))
vi.mock('@/lib/db/palette', () => ({ ensureSizes: mocks.ensureSizes, ensureColors: mocks.ensureColors }))
vi.mock('@/lib/db/variants', () => ({ syncGrid: mocks.syncGrid }))
vi.mock('@/lib/db/grid-write', () => ({ saveGrid: mocks.saveGrid }))

const PRODUCT = '00000000-0000-4000-8000-0000000000aa'
const LIST = '00000000-0000-4000-8000-0000000000bb'
const VARIANT = '00000000-0000-4000-8000-000000000001'

const STAFF = { id: 'u1', email: 'staff@example.test', name: 'Staff', role: 'staff' }

const CONTEXT = { request: new Request('https://example.test/admin/prodotti') }

const DRAFT: ProductPayload = {
  code: 'BORSA-01',
  position: 0,
  isPublished: false,
  translations: [{ locale: 'it', name: 'Borsa', summary: null, description: null, slug: 'borsa' }],
}

const AXES: GridAxesPayload = { productId: PRODUCT, sizes: ['S', 'M'], colors: ['nero'] }

const GRID: GridPayload = { priceListId: LIST, edits: [{ variantId: VARIANT, amountCents: 14900 }] }

const SIZES = [{ id: 's1', code: 'S' }]
const COLORS = [{ id: 'c1', code: 'nero' }]

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getSession.mockResolvedValue({ user: STAFF })
  mocks.createProduct.mockResolvedValue({ id: PRODUCT })
  mocks.updateProduct.mockResolvedValue('applied')
  mocks.ensureSizes.mockResolvedValue(SIZES)
  mocks.ensureColors.mockResolvedValue(COLORS)
  mocks.syncGrid.mockResolvedValue({ created: 4 })
  mocks.saveGrid.mockResolvedValue('applied')
})

describe('saveProduct', () => {
  it('crea il prodotto che non ha ancora un id e risponde con quello ricevuto', async () => {
    await expect(handleSaveProduct(DRAFT, CONTEXT)).resolves.toEqual({ id: PRODUCT })
    expect(mocks.createProduct).toHaveBeenCalledWith(mocks.db, DRAFT)
    expect(mocks.updateProduct).not.toHaveBeenCalled()
  })

  it("aggiorna il prodotto a cui punta l'id, senza l'id nel payload", async () => {
    await expect(handleSaveProduct({ ...DRAFT, id: PRODUCT }, CONTEXT)).resolves.toEqual({ id: PRODUCT })
    expect(mocks.updateProduct).toHaveBeenCalledWith(mocks.db, PRODUCT, DRAFT)
    expect(mocks.createProduct).not.toHaveBeenCalled()
  })

  it('segnala un id che non trova niente invece di creare un secondo prodotto', async () => {
    mocks.updateProduct.mockResolvedValue('not-found')

    const error = await rejectionOf(handleSaveProduct({ ...DRAFT, id: PRODUCT }, CONTEXT))

    expect(error.code).toBe('NOT_FOUND')
    expect(error.message).toBe(dictionary['admin.action.productNotFound'])
    expect(mocks.createProduct).not.toHaveBeenCalled()
  })

  it.each([
    ['code-taken', 'admin.action.codeTaken'],
    ['slug-taken', 'admin.action.productSlugTaken'],
    ['sku-taken', 'admin.action.skuTaken'],
  ] as const)('risponde CONFLICT quando il nuovo prodotto trova %s', async (outcome, key) => {
    mocks.createProduct.mockResolvedValue(outcome)

    const error = await rejectionOf(handleSaveProduct(DRAFT, CONTEXT))

    expect(error.code).toBe('CONFLICT')
    expect(error.message).toBe(dictionary[key])
  })

  it.each([
    ['code-taken', 'admin.action.codeTaken'],
    ['slug-taken', 'admin.action.productSlugTaken'],
  ] as const)('risponde CONFLICT quando la modifica trova %s', async (outcome, key) => {
    mocks.updateProduct.mockResolvedValue(outcome)

    const error = await rejectionOf(handleSaveProduct({ ...DRAFT, id: PRODUCT }, CONTEXT))

    expect(error.code).toBe('CONFLICT')
    expect(error.message).toBe(dictionary[key])
  })
})

describe('syncProductGrid', () => {
  it('fa dei codici le righe degli assi e risponde con le combinazioni create', async () => {
    await expect(handleSyncProductGrid(AXES, CONTEXT)).resolves.toEqual({ created: 4 })
    expect(mocks.ensureSizes).toHaveBeenCalledWith(mocks.db, AXES.sizes)
    expect(mocks.ensureColors).toHaveBeenCalledWith(mocks.db, AXES.colors)
    expect(mocks.syncGrid).toHaveBeenCalledWith(mocks.db, { productId: PRODUCT, sizes: SIZES, colors: COLORS })
  })

  it.each([
    ['sku-taken', 'CONFLICT', 'admin.action.skuTaken'],
    ['not-found', 'NOT_FOUND', 'admin.action.productNotFound'],
  ] as const)('traduce %s in %s', async (outcome, code, key) => {
    mocks.syncGrid.mockResolvedValue(outcome)

    const error = await rejectionOf(handleSyncProductGrid(AXES, CONTEXT))

    expect(error.code).toBe(code)
    expect(error.message).toBe(dictionary[key])
  })
})

describe('saveProductGrid', () => {
  it('consegna le celle al listino che la griglia ha mostrato', async () => {
    await expect(handleSaveProductGrid(GRID, CONTEXT)).resolves.toEqual({ ok: true })
    expect(mocks.saveGrid).toHaveBeenCalledWith(mocks.db, LIST, GRID.edits)
  })

  it.each([
    ['sku-taken', 'CONFLICT', 'admin.action.skuTaken'],
    ['not-found', 'NOT_FOUND', 'admin.action.stale'],
  ] as const)('traduce %s in %s', async (outcome, code, key) => {
    mocks.saveGrid.mockResolvedValue(outcome)

    const error = await rejectionOf(handleSaveProductGrid(GRID, CONTEXT))

    expect(error.code).toBe(code)
    expect(error.message).toBe(dictionary[key])
  })
})

describe('la guardia davanti a ogni handler del catalogo', () => {
  const writers = () => [mocks.createProduct, mocks.updateProduct, mocks.ensureSizes, mocks.syncGrid, mocks.saveGrid]

  it.each([
    [null, 'UNAUTHORIZED'],
    [{ user: { ...STAFF, role: 'customer' } }, 'FORBIDDEN'],
  ])('ferma chi non è staff prima di ogni scrittura (%#)', async (session, code) => {
    mocks.getSession.mockResolvedValue(session)

    expect((await rejectionOf(handleSaveProduct(DRAFT, CONTEXT))).code).toBe(code)
    expect((await rejectionOf(handleSyncProductGrid(AXES, CONTEXT))).code).toBe(code)
    expect((await rejectionOf(handleSaveProductGrid(GRID, CONTEXT))).code).toBe(code)
    for (const writer of writers()) expect(writer).not.toHaveBeenCalled()
  })
})
