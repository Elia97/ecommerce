import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { authSchema } from '@/lib/db/schema/auth'
import type { BrevoResult, SendEmailParams } from '@/lib/vendor/brevo'

const betterAuth = vi.fn((options: Record<string, unknown>) => ({ options }))
const drizzleAdapter = vi.fn((_db: unknown, _options: { provider: string; schema: object }) => 'adapter')
const getDb = vi.fn(() => 'db')
const sendTransactionalEmail = vi.fn(async (_params: SendEmailParams): Promise<BrevoResult> => ({ ok: true }))
const waitUntil = vi.fn()

vi.mock('better-auth', () => ({ betterAuth }))
vi.mock('better-auth/adapters/drizzle', () => ({ drizzleAdapter }))
vi.mock('@/lib/db/client', () => ({ getDb }))
vi.mock('@/lib/vendor/brevo', () => ({ sendTransactionalEmail }))
vi.mock('@vercel/functions', () => ({ waitUntil }))

const SECRET = 'a'.repeat(32)

async function fresh() {
  vi.resetModules()
  return import('@/lib/auth/server')
}

interface Options {
  secret: string | undefined
  emailAndPassword: { enabled: boolean; requireEmailVerification: boolean; minPasswordLength: number }
  emailVerification: { sendOnSignUp: boolean; sendOnSignIn: boolean; sendVerificationEmail: unknown }
  user: { additionalFields: { role: { input: boolean; defaultValue: string } } }
  advanced: {
    useSecureCookies: boolean
    defaultCookieAttributes: { httpOnly: boolean; sameSite: string }
    backgroundTasks: { handler: unknown }
  }
}

async function options(): Promise<Options> {
  ;(await fresh()).getAuth()
  return betterAuth.mock.calls[0]?.[0] as unknown as Options
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('BETTER_AUTH_SECRET', SECRET)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('getAuth', () => {
  it('builds once and reuses the instance', async () => {
    const { getAuth } = await fresh()
    expect(getAuth()).toBe(getAuth())
    expect(betterAuth).toHaveBeenCalledOnce()
  })

  it('does not reach the database at import time', async () => {
    await fresh()
    expect(getDb).not.toHaveBeenCalled()
  })

  it('hands the adapter the authentication tables', async () => {
    ;(await fresh()).getAuth()
    const [db, adapterOptions] = drizzleAdapter.mock.calls[0] ?? []
    expect(db).toBe('db')
    expect(adapterOptions?.provider).toBe('pg')
    expect(Object.keys(adapterOptions?.schema ?? {})).toEqual(Object.keys(authSchema))
  })
})

describe('the options it hands to Better Auth', () => {
  it('opens sign-up with a password, but no session before the email is verified', async () => {
    const { emailAndPassword, emailVerification } = await options()
    expect(emailAndPassword).toMatchObject({ enabled: true, requireEmailVerification: true, minPasswordLength: 8 })
    expect(emailVerification).toMatchObject({ sendOnSignUp: true, sendOnSignIn: true })
  })

  it('keeps role out of any incoming payload, and hands a sign-up the customer role', async () => {
    expect((await options()).user.additionalFields.role).toMatchObject({ input: false, defaultValue: 'customer' })
  })

  it('asks for HttpOnly, SameSite cookies, secure only in production', async () => {
    const { advanced } = await options()
    expect(advanced.defaultCookieAttributes).toEqual({ httpOnly: true, sameSite: 'lax' })
    expect(advanced.useSecureCookies).toBe(false)
  })

  it('answers before the emails go out, through waitUntil', async () => {
    expect((await options()).advanced.backgroundTasks.handler).toBe(waitUntil)
  })

  it('signs with BETTER_AUTH_SECRET', async () => {
    expect((await options()).secret).toBe(SECRET)
  })
})

describe('authSecret', () => {
  it('lets development run with a short secret, which Better Auth only warns about', async () => {
    vi.stubEnv('BETTER_AUTH_SECRET', 'short')
    expect((await fresh()).authSecret()).toBe('short')
  })

  it.each([
    ['the literal Vercel hands over for a Sensitive variable', '[SENSITIVE]'],
    ['a missing secret', undefined],
  ])('refuses in production %s', async (_label, value) => {
    vi.stubEnv('PROD', true)
    vi.stubEnv('BETTER_AUTH_SECRET', value)
    const { authSecret } = await fresh()
    expect(() => authSecret()).toThrow('BETTER_AUTH_SECRET shorter than 32 characters')
  })

  it('accepts in production a secret of 32 characters', async () => {
    vi.stubEnv('PROD', true)
    expect((await fresh()).authSecret()).toBe(SECRET)
  })
})

describe('trustedOrigins', () => {
  it('trusts every host a Vercel deployment answers on', async () => {
    vi.stubEnv('VERCEL_URL', 'site-abc123.vercel.app')
    vi.stubEnv('VERCEL_BRANCH_URL', 'site-git-feat.vercel.app')
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'www.example.test')
    expect((await fresh()).trustedOrigins()).toEqual([
      'https://site-abc123.vercel.app',
      'https://site-git-feat.vercel.app',
      'https://www.example.test',
    ])
  })

  it('outside Vercel trusts nothing more than the site', async () => {
    vi.stubEnv('VERCEL_URL', '')
    vi.stubEnv('VERCEL_BRANCH_URL', '')
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', '')
    vi.stubEnv('DEV', false)
    expect((await fresh()).trustedOrigins(new Request('http://localhost:4321/api/auth/ok'))).toEqual([])
  })

  it('in development trusts the origin of the request, whatever port the server took', async () => {
    vi.stubEnv('VERCEL_URL', '')
    vi.stubEnv('VERCEL_BRANCH_URL', '')
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', '')
    vi.stubEnv('DEV', true)
    const { trustedOrigins } = await fresh()
    expect(trustedOrigins(new Request('http://localhost:4322/api/auth/ok'))).toEqual(['http://localhost:4322'])
    expect(trustedOrigins()).toEqual([])
  })
})

describe('sendVerificationEmail', () => {
  const user = { email: 'mario@example.test', name: 'Mario' }
  const url = 'https://example.test/api/auth/verify-email?token=t'

  it('sends the verification link to the new account through Brevo', async () => {
    await (await fresh()).sendVerificationEmail({ user, url })
    const [params] = sendTransactionalEmail.mock.calls[0] ?? []
    expect(params?.to).toEqual([user])
    expect(params?.tags).toEqual(['email-verification'])
    expect(params?.htmlContent).toContain(url)
    expect(params?.htmlContent).toContain('Il link vale 60 minuti.')
  })

  it('logs a failed send instead of throwing into Better Auth', async () => {
    sendTransactionalEmail.mockResolvedValueOnce({ ok: false, error: 'brevo said no' })
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    await (await fresh()).sendVerificationEmail({ user, url })
    expect(error).toHaveBeenCalledWith('[auth] email-verification email failed:', 'brevo said no')
  })
})
