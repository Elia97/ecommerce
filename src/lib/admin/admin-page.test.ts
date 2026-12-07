import { beforeEach, describe, expect, it, vi } from 'vitest'

import { openAdminPage } from '@/lib/admin/admin-page'
import { requireRole, type SessionUser } from '@/lib/auth/guard'

import { it as dictionary } from '@/i18n/admin/it'

vi.mock('@/lib/auth/guard')

const STAFF: SessionUser = { id: 'staff-1', email: 'staff@example.test', name: 'Staff di prova', role: 'staff' }
const PAGE = { request: new Request('https://example.test/admin/listini'), currentLocale: 'it' }

beforeEach(() => {
  vi.clearAllMocks()
})

describe('openAdminPage', () => {
  it.each([
    ['senza sessione', 302],
    ['con un ruolo diverso da staff', 403],
  ])('%s lascia alla pagina la risposta della guardia', async (_, status) => {
    const response = new Response(null, { status })
    vi.mocked(requireRole).mockResolvedValue({ ok: false, response })

    expect(await openAdminPage(PAGE)).toEqual({ ok: false, response })
  })

  it('chiede il ruolo staff sulla richiesta della pagina', async () => {
    vi.mocked(requireRole).mockResolvedValue({ ok: true, user: STAFF })

    await openAdminPage(PAGE)

    expect(requireRole).toHaveBeenCalledWith(PAGE.request, ['staff'])
  })

  it("allo staff dà l'utente e i testi del pannello", async () => {
    vi.mocked(requireRole).mockResolvedValue({ ok: true, user: STAFF })

    const page = await openAdminPage(PAGE)

    expect(page).toMatchObject({ ok: true, user: STAFF })
    expect(page.ok ? page.t('admin.title') : undefined).toBe(dictionary['admin.title'])
  })
})
