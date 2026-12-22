import { afterEach, describe, expect, it, vi } from 'vitest'

const POLICY_ID = '7654321'

async function loadWithSwitch(value: string) {
  vi.resetModules()
  vi.stubEnv('PUBLIC_IUBENDA_COOKIE_POLICY_ID', POLICY_ID)
  vi.stubEnv('IUBENDA_DOCUMENTS_API', value)
  return (await import('@/lib/legal/documents')).getLegalDoc
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  vi.resetModules()
})

describe('getLegalDoc — documents API switched off', () => {
  it.each(['', 'false'])('fetches nothing with a configured policy when the switch is "%s"', async (value) => {
    const getLegalDoc = await loadWithSwitch(value)
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status: 403 } as Response)

    expect(await getLegalDoc('privacy')).toBeNull()
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('does not fail a production build', async () => {
    vi.stubEnv('PROD', true)
    const getLegalDoc = await loadWithSwitch('')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status: 403 } as Response)

    await expect(getLegalDoc('cookie-policy')).resolves.toBeNull()
  })
})
