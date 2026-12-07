import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { sendPasswordResetEmail, sendVerificationEmail } from '@/lib/auth/server'
import type { BrevoResult, SendEmailParams } from '@/lib/vendor/brevo'

const { sendTransactionalEmail } = vi.hoisted(() => ({
  sendTransactionalEmail: vi.fn(async (_params: SendEmailParams): Promise<BrevoResult> => ({ ok: true })),
}))

vi.mock('@/lib/vendor/brevo', () => ({ sendTransactionalEmail }))
vi.mock('@/lib/db/client', () => ({ getDb: vi.fn() }))
vi.mock('@vercel/functions', () => ({ waitUntil: vi.fn() }))

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('sendVerificationEmail', () => {
  const user = { email: 'mario@example.test', name: 'Mario' }
  const url = 'https://example.test/api/auth/verify-email?token=t'

  it('sends the verification link to the new account through Brevo', async () => {
    await sendVerificationEmail({ user, url })
    const [params] = sendTransactionalEmail.mock.calls[0] ?? []
    expect(params?.to).toEqual([user])
    expect(params?.tags).toEqual(['email-verification'])
    expect(params?.htmlContent).toContain(url)
    expect(params?.htmlContent).toContain('Il link vale 60 minuti.')
  })

  it('logs a failed send instead of throwing into Better Auth', async () => {
    sendTransactionalEmail.mockResolvedValueOnce({ ok: false, error: 'brevo said no' })
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    await sendVerificationEmail({ user, url })
    expect(error).toHaveBeenCalledWith('[auth] email-verification email failed:', 'brevo said no')
  })
})

describe('sendPasswordResetEmail', () => {
  const user = { email: 'mario@example.test', name: 'Mario' }
  const url = 'https://example.test/api/auth/reset-password/t?callbackURL=%2Freimposta-password'

  it('sends the reset link through Brevo, with its own tag', async () => {
    await sendPasswordResetEmail({ user, url })
    const [params] = sendTransactionalEmail.mock.calls[0] ?? []
    expect(params?.to).toEqual([user])
    expect(params?.tags).toEqual(['password-reset'])
    expect(params?.htmlContent).toContain('Il link vale 60 minuti')
  })

  it('logs a failed send instead of throwing into Better Auth', async () => {
    sendTransactionalEmail.mockResolvedValueOnce({ ok: false, error: 'brevo said no' })
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    await sendPasswordResetEmail({ user, url })
    expect(error).toHaveBeenCalledWith('[auth] password-reset email failed:', 'brevo said no')
  })
})
