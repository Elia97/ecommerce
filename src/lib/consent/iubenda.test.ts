import { describe, expect, it, vi } from 'vitest'

import type { ConsentPreference } from '@/lib/consent/gate'
import { buildCsConfiguration } from '@/lib/consent/iubenda'

const ORIGIN = 'https://acme.test'

const CONFIG = {
  siteId: '1234567',
  cookiePolicyId: '7654321',
  lang: 'it',
  cookiePolicyPath: '/cookie-policy',
  privacyPolicyPath: '/privacy',
}

const csOptions = (onPreference: (pref: ConsentPreference) => void = vi.fn()) => ({
  ...CONFIG,
  cookiePolicyUrl: `${ORIGIN}/cookie-policy`,
  privacyPolicyUrl: `${ORIGIN}/privacy`,
  onPreference,
})

describe('buildCsConfiguration', () => {
  // Numeri, non stringhe: il widget di iubenda rifiuta in silenzio la forma stringa.
  it('converts the ids to numbers', () => {
    const cfg = buildCsConfiguration(csOptions())
    expect(cfg.siteId).toBe(1234567)
    expect(cfg.cookiePolicyId).toBe(7654321)
  })

  // [HARD] La navigazione continuata non è consenso secondo le linee guida 2021 del Garante.
  it('never accepts consent on continued browsing', () => {
    expect(buildCsConfiguration(csOptions()).consentOnContinuedBrowsing).toBe(false)
  })

  it('shows accept, reject and customize on the first layer, without the close button', () => {
    const { banner } = buildCsConfiguration(csOptions())

    expect(banner.acceptButtonDisplay).toBe(true)
    expect(banner.rejectButtonDisplay).toBe(true)
    expect(banner.customizeButtonDisplay).toBe(true)
    expect(banner.closeButtonDisplay).toBe(false)
  })

  it('lists the purposes on the banner and offers explicit withdrawal', () => {
    const { banner } = buildCsConfiguration(csOptions())

    expect(banner.listPurposes).toBe(true)
    expect(banner.explicitWithdrawal).toBe(true)
  })

  it('asks for per-purpose consent, which is what the gate maps', () => {
    expect(buildCsConfiguration(csOptions()).perPurposeConsent).toBe(true)
  })

  it('sends both policy links to the pages of the site, opened in a new tab', () => {
    const cfg = buildCsConfiguration(csOptions())

    expect(cfg.cookiePolicyUrl).toBe(`${ORIGIN}/cookie-policy`)
    expect(cfg.privacyPolicyUrl).toBe(`${ORIGIN}/privacy`)
    expect(cfg.cookiePolicyInOtherWindow).toBe(true)
    expect(cfg.privacyPolicyInOtherWindow).toBe(true)
  })

  it('omits a policy URL the site does not publish', () => {
    const cfg = buildCsConfiguration({ ...csOptions(), cookiePolicyUrl: '', privacyPolicyUrl: '' })

    expect(cfg).not.toHaveProperty('cookiePolicyUrl')
    expect(cfg).not.toHaveProperty('privacyPolicyUrl')
  })

  it('routes both the fresh and the stored preference to the same handler', () => {
    const onPreference = vi.fn()
    const { callback } = buildCsConfiguration(csOptions(onPreference))
    const pref: ConsentPreference = { consent: true }

    callback.onPreferenceExpressed(pref)
    callback.onConsentRead(pref)

    expect(onPreference).toHaveBeenCalledTimes(2)
  })
})

describe('buildCsConfiguration — consent cookie', () => {
  it('stores the consent on the exact host', () => {
    expect(buildCsConfiguration(csOptions()).localConsentDomainExact).toBe(true)
  })
})
