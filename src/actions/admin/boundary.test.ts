import { rejectionOf, spyOnConsoleError } from '@test/helpers/actions'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { account } from '@/i18n/account'
import { it as dictionary } from '@/i18n/strings/it'

import { saveCategory } from '@/actions/admin/categories'

const mocks = vi.hoisted(() => ({ getSession: vi.fn(), saveCategoryTranslations: vi.fn() }))

vi.mock('@/lib/auth/server', () => ({ getAuth: () => ({ api: { getSession: mocks.getSession } }) }))
vi.mock('@/lib/db/client', () => ({ getDb: () => ({}) }))
vi.mock('@/lib/db/categories', () => ({
  createCategory: vi.fn(),
  saveCategoryTranslations: mocks.saveCategoryTranslations,
}))

interface Registered {
  input: { parse(payload: unknown): unknown }
  handler(input: unknown, context: unknown): Promise<unknown>
}

const registered = saveCategory as unknown as Registered

const CONTEXT = { request: new Request('https://example.test/admin/categorie') }

const TEXTS = {
  id: '00000000-0000-4000-8000-0000000000aa',
  translations: [{ locale: 'it', name: 'Borse', description: null, slug: 'borse' }],
}

const INTERNAL = new Error('relation "category_translation" does not exist')

beforeEach(() => {
  mocks.getSession.mockResolvedValue({ user: { id: 'u1', email: 'staff@example.test', name: 'Staff', role: 'staff' } })
  mocks.saveCategoryTranslations.mockResolvedValue(true)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("il confine d'errore delle azioni del pannello", () => {
  it("accetta il payload senza lingua e lo porta all'handler nella lingua di default", () => {
    expect(registered.input.parse(TEXTS)).toEqual({ ...TEXTS, locale: 'it' })
  })

  it("registra l'errore sfuggito con l'ambito del pannello, e allo staff manda il messaggio generico", async () => {
    const consoleError = spyOnConsoleError()
    mocks.saveCategoryTranslations.mockRejectedValue(INTERNAL)

    const error = await rejectionOf(registered.handler({ ...TEXTS, locale: 'it' }, CONTEXT))

    expect(error.code).toBe('INTERNAL_SERVER_ERROR')
    expect(error.message).toBe(dictionary['forms.action.unexpected'])
    expect(consoleError).toHaveBeenCalledWith('[admin/saveCategory] unhandled error:', INTERNAL)
  })

  it('lascia passare invariato il rifiuto della guardia, con il testo del dizionario degli account', async () => {
    const consoleError = spyOnConsoleError()
    mocks.getSession.mockResolvedValue(null)

    const error = await rejectionOf(registered.handler({ ...TEXTS, locale: 'it' }, CONTEXT))

    expect(error.code).toBe('UNAUTHORIZED')
    expect(error.message).toBe(account.it['account.sessionExpired'])
    expect(consoleError).not.toHaveBeenCalled()
  })
})
