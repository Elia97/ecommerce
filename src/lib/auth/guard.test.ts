import { beforeEach, describe, expect, it, vi } from 'vitest'

import { assertRole, currentUser, requireRole } from '@/lib/auth/guard'

import { account } from '@/i18n/account'

const getSession = vi.fn()

vi.mock('@/lib/auth/server', () => ({ getAuth: () => ({ api: { getSession } }) }))

const STAFF = { id: 'u1', email: 'staff@example.test', name: 'Staff', role: 'staff' }

function request(url = 'https://example.test/admin'): Request {
  return new Request(url)
}

beforeEach(() => {
  getSession.mockReset()
})

describe('currentUser', () => {
  it('returns the signed-in user, without the rest of the session', async () => {
    getSession.mockResolvedValue({ user: { ...STAFF, emailVerified: true, image: null } })
    expect(await currentUser(request())).toEqual(STAFF)
  })

  it('reads the session from the request cookies', async () => {
    getSession.mockResolvedValue(null)
    const incoming = new Request('https://example.test/admin', { headers: { cookie: 'session=abc' } })
    await currentUser(incoming)
    expect(getSession).toHaveBeenCalledWith({ headers: incoming.headers })
  })

  it('returns null without a session', async () => {
    getSession.mockResolvedValue(null)
    expect(await currentUser(request())).toBeNull()
  })

  it('refuses a role it does not know', async () => {
    getSession.mockResolvedValue({ user: { ...STAFF, role: 'root' } })
    expect(await currentUser(request())).toBeNull()
  })
})

describe('requireRole', () => {
  it('lets an allowed role through', async () => {
    getSession.mockResolvedValue({ user: STAFF })
    expect(await requireRole(request(), ['staff'])).toEqual({ ok: true, user: STAFF })
  })

  it('sends an anonymous visitor to the sign-in, remembering where they were going', async () => {
    getSession.mockResolvedValue(null)
    const guard = await requireRole(request('https://example.test/admin/ordini?pagina=2'), ['staff'])
    if (guard.ok) throw new Error('expected a refusal')
    expect(guard.response.status).toBe(302)
    const location = new URL(guard.response.headers.get('location') ?? '')
    expect(location.origin).toBe('https://example.test')
    expect(location.pathname).toBe('/accedi')
    expect(location.searchParams.get('next')).toBe('/admin/ordini')
  })

  it('answers 403 to a signed-in customer asking for staff, not a redirect', async () => {
    getSession.mockResolvedValue({ user: { ...STAFF, role: 'customer' } })
    const guard = await requireRole(request(), ['staff'])
    if (guard.ok) throw new Error('expected a refusal')
    expect(guard.response.status).toBe(403)
  })

  it('accepts any of several allowed roles', async () => {
    getSession.mockResolvedValue({ user: { ...STAFF, role: 'customer' } })
    expect((await requireRole(request(), ['staff', 'customer'])).ok).toBe(true)
  })
})

async function refusal(promise: Promise<unknown>): Promise<{ code: string; message: string }> {
  try {
    await promise
  } catch (error) {
    return error as { code: string; message: string }
  }
  throw new Error('expected an ActionError, the guard resolved instead')
}

describe('assertRole', () => {
  it('returns the user of an allowed role', async () => {
    getSession.mockResolvedValue({ user: STAFF })
    expect(await assertRole(request(), ['staff'])).toEqual(STAFF)
  })

  it('refuses an anonymous call as unauthorized, in the language of the page', async () => {
    getSession.mockResolvedValue(null)
    const error = await refusal(assertRole(request(), ['staff'], 'it'))
    expect([error.code, error.message]).toEqual(['UNAUTHORIZED', account.it['account.sessionExpired']])
  })

  it('refuses a role outside the list as forbidden', async () => {
    getSession.mockResolvedValue({ user: { ...STAFF, role: 'customer' } })
    const error = await refusal(assertRole(request(), ['staff']))
    expect([error.code, error.message]).toEqual(['FORBIDDEN', account.it['account.forbidden']])
  })
})
