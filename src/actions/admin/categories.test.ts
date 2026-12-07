import { rejectionOf } from '@test/helpers/actions'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { it as dictionary } from '@/i18n/admin/it'

import { handleCreateCategory, handleSaveCategory, handleSaveProductCategories } from '@/actions/admin/categories'
import type { CategoryPayload, ProductCategoriesPayload } from '@/actions/admin/categories-input'

const mocks = vi.hoisted(() => ({
  db: { connection: 'fake' },
  getSession: vi.fn(),
  createCategory: vi.fn(),
  saveCategoryTranslations: vi.fn(),
  saveCategoryLinks: vi.fn(),
}))

vi.mock('@/lib/auth/server', () => ({ getAuth: () => ({ api: { getSession: mocks.getSession } }) }))
vi.mock('@/lib/db/client', () => ({ getDb: () => mocks.db }))
vi.mock('@/lib/db/categories', () => ({
  createCategory: mocks.createCategory,
  saveCategoryTranslations: mocks.saveCategoryTranslations,
}))
vi.mock('@/lib/db/category-links', () => ({ saveCategoryLinks: mocks.saveCategoryLinks }))

const CATEGORY = '00000000-0000-4000-8000-0000000000aa'
const PRODUCT = '00000000-0000-4000-8000-0000000000bb'
const EXTRAS = '00000000-0000-4000-8000-0000000000cc'

const STAFF = { id: 'u1', email: 'staff@example.test', name: 'Staff', role: 'staff' }

const CONTEXT = { request: new Request('https://example.test/admin/categorie') }

const NEW = { code: 'borse-uomo', position: 10 }

const TEXTS: CategoryPayload = {
  id: CATEGORY,
  translations: [{ locale: 'it', name: 'Borse', description: null, slug: 'borse' }],
}

const LINKS: ProductCategoriesPayload = { productId: PRODUCT, categoryIds: [EXTRAS, CATEGORY] }

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getSession.mockResolvedValue({ user: STAFF })
  mocks.createCategory.mockResolvedValue(CATEGORY)
  mocks.saveCategoryTranslations.mockResolvedValue('applied')
  mocks.saveCategoryLinks.mockResolvedValue('applied')
})

describe('createCategory', () => {
  it('crea la categoria con codice e ordine, e risponde con il suo id', async () => {
    await expect(handleCreateCategory(NEW, CONTEXT)).resolves.toEqual({ id: CATEGORY })
    expect(mocks.createCategory).toHaveBeenCalledWith(mocks.db, 'borse-uomo', 10)
  })

  it('solleva un conflitto quando il codice è già di un’altra categoria', async () => {
    mocks.createCategory.mockResolvedValue(null)

    const error = await rejectionOf(handleCreateCategory(NEW, CONTEXT))

    expect(error.code).toBe('CONFLICT')
    expect(error.message).toBe(dictionary['admin.action.codeTaken'])
  })
})

describe('saveCategory', () => {
  it('consegna i testi alla categoria a cui appartengono', async () => {
    await expect(handleSaveCategory(TEXTS, CONTEXT)).resolves.toEqual({ ok: true })
    expect(mocks.saveCategoryTranslations).toHaveBeenCalledWith(mocks.db, CATEGORY, TEXTS.translations)
  })

  it('solleva un conflitto quando uno degli slug è di un’altra categoria, così il form tiene quello che è scritto', async () => {
    mocks.saveCategoryTranslations.mockResolvedValue('slug-taken')

    const error = await rejectionOf(handleSaveCategory(TEXTS, CONTEXT))

    expect(error.code).toBe('CONFLICT')
    expect(error.message).toBe(dictionary['admin.action.slugTaken'])
  })

  it('dice che la categoria non c’è più quando è stata cancellata nel frattempo', async () => {
    mocks.saveCategoryTranslations.mockResolvedValue('not-found')

    const error = await rejectionOf(handleSaveCategory(TEXTS, CONTEXT))

    expect(error.code).toBe('NOT_FOUND')
    expect(error.message).toBe(dictionary['admin.action.categoryNotFound'])
  })
})

describe('saveProductCategories', () => {
  it('consegna al prodotto le categorie scelte, nell’ordine in cui arrivano', async () => {
    await expect(handleSaveProductCategories(LINKS, CONTEXT)).resolves.toEqual({ ok: true })
    expect(mocks.saveCategoryLinks).toHaveBeenCalledWith(mocks.db, PRODUCT, [EXTRAS, CATEGORY])
  })

  it('chiede di ricaricare quando il prodotto o una categoria sono stati cancellati', async () => {
    mocks.saveCategoryLinks.mockResolvedValue('not-found')

    const error = await rejectionOf(handleSaveProductCategories(LINKS, CONTEXT))

    expect(error.code).toBe('NOT_FOUND')
    expect(error.message).toBe(dictionary['admin.action.stale'])
  })
})

describe('la guardia davanti a ogni handler delle categorie', () => {
  const writers = () => [mocks.createCategory, mocks.saveCategoryTranslations, mocks.saveCategoryLinks]

  it.each([
    [null, 'UNAUTHORIZED'],
    [{ user: { ...STAFF, role: 'customer' } }, 'FORBIDDEN'],
  ])('ferma chi non è staff prima di ogni scrittura (%#)', async (session, code) => {
    mocks.getSession.mockResolvedValue(session)

    expect((await rejectionOf(handleCreateCategory(NEW, CONTEXT))).code).toBe(code)
    expect((await rejectionOf(handleSaveCategory(TEXTS, CONTEXT))).code).toBe(code)
    expect((await rejectionOf(handleSaveProductCategories(LINKS, CONTEXT))).code).toBe(code)
    for (const writer of writers()) expect(writer).not.toHaveBeenCalled()
  })
})
