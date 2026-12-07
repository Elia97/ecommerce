import { renderToFragment } from '@test/container'
import { describe, expect, it, vi } from 'vitest'

import SignIn, { prerender as signInPrerender } from '@/pages/accedi.astro'
import ResetPassword, { prerender as resetPrerender } from '@/pages/reimposta-password.astro'

const { currentUser } = vi.hoisted(() => ({
  currentUser: vi.fn<(request: Request) => Promise<unknown>>(() => Promise.resolve(null)),
}))

vi.mock('@/lib/auth/guard', () => ({ currentUser }))

describe('le pagine dell’account', () => {
  it.each([
    ['/accedi', signInPrerender],
    ['/reimposta-password', resetPrerender],
  ])(
    '%s è resa a richiesta, quindi fuori da ClientRouter e dentro lo smoke delle pagine a richiesta',
    (_path, prerender) => {
      expect(prerender).toBe(false)
    },
  )

  it('/accedi legge la sessione dalla richiesta', async () => {
    const request = new Request('https://example.com/accedi')
    currentUser.mockResolvedValueOnce({ id: 'u1', email: 'ada@example.test', name: 'Ada', role: 'customer' })

    const document = await renderToFragment(SignIn, { request })

    expect(currentUser).toHaveBeenCalledWith(request)
    expect(document.querySelector('[data-signed-in]')).not.toBeNull()
  })

  it('/reimposta-password si apre senza sessione', async () => {
    const document = await renderToFragment(ResetPassword, {
      request: new Request('https://example.com/reimposta-password'),
    })

    expect(document.querySelector('form[data-request-reset]')).not.toBeNull()
  })
})
