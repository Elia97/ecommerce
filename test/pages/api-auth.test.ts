import type { APIContext } from 'astro'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const screenAuthRequest = vi.fn<(request: Request, clientAddress: string) => Promise<Response | null>>()
const handler = vi.fn((_request: Request) => Promise.resolve(new Response('from better auth')))

vi.mock('@/lib/auth/request-screen', () => ({ screenAuthRequest }))
vi.mock('@/lib/auth/server', () => ({ getAuth: () => ({ handler }) }))

const CLIENT = '203.0.113.10'

async function call(request: Request): Promise<Response> {
  const route = await import('@/pages/api/auth/[...all]')
  return (route.ALL as (context: APIContext) => Promise<Response>)({
    request,
    clientAddress: CLIENT,
  } as APIContext)
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('/api/auth/*', () => {
  it('is rendered on demand', async () => {
    expect((await import('@/pages/api/auth/[...all]')).prerender).toBe(false)
  })

  it('hands Better Auth the request the screen lets through', async () => {
    screenAuthRequest.mockResolvedValue(null)
    const request = new Request('https://example.test/api/auth/sign-up/email', { method: 'POST' })
    expect(await (await call(request)).text()).toBe('from better auth')
    expect(screenAuthRequest).toHaveBeenCalledWith(request, CLIENT)
    expect(handler).toHaveBeenCalledWith(request)
  })

  it('answers with the screen, without reaching Better Auth', async () => {
    screenAuthRequest.mockResolvedValue(new Response(null, { status: 429 }))
    const response = await call(new Request('https://example.test/api/auth/sign-up/email', { method: 'POST' }))
    expect(response.status).toBe(429)
    expect(handler).not.toHaveBeenCalled()
  })
})
