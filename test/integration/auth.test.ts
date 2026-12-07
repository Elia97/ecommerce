import { openTestDb, testDatabaseUrl } from '@test/helpers/neon-branch'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { user } from '@/lib/db/schema/auth'

const url = testDatabaseUrl()
const email = `sign-up-${crypto.randomUUID()}@example.test`

async function auth() {
  return (await import('@/lib/auth/server')).getAuth()
}

describe.skipIf(!url)('Better Auth on the test branch', () => {
  beforeAll(() => {
    vi.stubEnv('DATABASE_URL', url ?? '')
    vi.stubEnv('BETTER_AUTH_SECRET', crypto.randomUUID().repeat(2))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterAll(async () => {
    await openTestDb(url ?? '')
      .delete(user)
      .where(eq(user.email, email))
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('signs up a customer, whatever role the request asks for', async () => {
    const body = { email, password: 'correct horse battery', name: 'Mario', role: 'staff' }
    await (await auth()).api.signUpEmail({ body })
    const [created] = await openTestDb(url ?? '')
      .select({ role: user.role, emailVerified: user.emailVerified })
      .from(user)
      .where(eq(user.email, email))
    expect(created).toEqual({ role: 'customer', emailVerified: false })
  })

  it('opens no session before the email is verified', async () => {
    const signIn = (await auth()).api.signInEmail({ body: { email, password: 'correct horse battery' } })
    await expect(signIn).rejects.toMatchObject({ body: { code: 'EMAIL_NOT_VERIFIED' } })
  })
})
