import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { screenAuthRequest } from '@/lib/auth/request-screen'
import { HONEYPOT_FIELD } from '@/lib/forms/honeypot'
import { resetRateLimit } from '@/lib/forms/rate-limit'

const SIGN_UP = 'https://example.test/api/auth/sign-up/email'
const RESEND = 'https://example.test/api/auth/send-verification-email'
const RESET = 'https://example.test/api/auth/request-password-reset'
const CLIENT = '203.0.113.10'

function post(url: string, body: unknown): Request {
  return new Request(url, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) })
}

beforeEach(() => {
  resetRateLimit()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('screenAuthRequest', () => {
  it('lets a read through untouched', async () => {
    expect(await screenAuthRequest(new Request('https://example.test/api/auth/get-session'), CLIENT)).toBeNull()
  })

  it('lets a POST to another endpoint through, however often', async () => {
    for (let i = 0; i < 10; i++) {
      expect(await screenAuthRequest(post('https://example.test/api/auth/sign-in/email', {}), CLIENT)).toBeNull()
    }
  })

  it.each([
    [SIGN_UP, { token: null }],
    [RESEND, { status: true }],
    [RESET, { status: true, message: 'If this email exists in our system, check your email for the reset link' }],
  ])('answers %s filled by a bot as if it went through', async (url, answer) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const response = await screenAuthRequest(post(url, { email: 'bot@example.test', [HONEYPOT_FIELD]: 'x' }), CLIENT)
    expect(response?.status).toBe(200)
    expect(await response?.json()).toEqual(answer)
    expect(warn).toHaveBeenCalledOnce()
  })

  it.each([
    ['an empty honeypot', { email: 'a@example.test', [HONEYPOT_FIELD]: '  ' }],
    ['a body that is not JSON', 'email=a'],
    ['a JSON body that is not an object', 'null'],
  ])('lets through %s', async (_label, body) => {
    expect(await screenAuthRequest(post(SIGN_UP, body), CLIENT)).toBeNull()
  })

  it('leaves the body readable for Better Auth', async () => {
    const request = post(SIGN_UP, { email: 'a@example.test' })
    await screenAuthRequest(request, CLIENT)
    expect(await request.json()).toEqual({ email: 'a@example.test' })
  })

  it('answers 429 past the limit, per endpoint and per address', async () => {
    for (let i = 0; i < 5; i++) expect(await screenAuthRequest(post(SIGN_UP, {}), CLIENT)).toBeNull()
    const limited = await screenAuthRequest(post(SIGN_UP, {}), CLIENT)
    expect(limited?.status).toBe(429)
    expect(await screenAuthRequest(post(RESEND, {}), CLIENT)).toBeNull()
    expect(await screenAuthRequest(post(SIGN_UP, {}), '198.51.100.7')).toBeNull()
  })

  it('limits the reset request too, which sends an email to whatever address it is given', async () => {
    for (let i = 0; i < 5; i++) expect(await screenAuthRequest(post(RESET, {}), CLIENT)).toBeNull()
    expect((await screenAuthRequest(post(RESET, {}), CLIENT))?.status).toBe(429)
  })
})
