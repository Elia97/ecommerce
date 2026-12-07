import { describe, expect, it } from 'vitest'

import { renderEmailVerification } from '@/lib/auth/account-email'
import { SITE } from '@/lib/site'

const URL_WITH_TOKEN = 'https://example.test/api/auth/verify-email?token=a&callbackURL=/'

describe('renderEmailVerification', () => {
  it('names the site in the subject', () => {
    expect(renderEmailVerification(URL_WITH_TOKEN, 60).subject).toBe(`Conferma il tuo indirizzo email — ${SITE.name}`)
  })

  it('links the button to the verification URL, escaped', () => {
    expect(renderEmailVerification(URL_WITH_TOKEN, 60).html).toContain(
      'href="https://example.test/api/auth/verify-email?token=a&amp;callbackURL=/"',
    )
  })

  it('says how long the link lasts', () => {
    expect(renderEmailVerification(URL_WITH_TOKEN, 45).html).toContain('Il link vale 45 minuti.')
  })

  it('sits in the shared layout, in the language asked for', () => {
    const { html } = renderEmailVerification(URL_WITH_TOKEN, 60, 'it')
    expect(html).toMatch(/^<!doctype html><html lang="it">/)
    expect(html).toContain('Conferma l’indirizzo')
  })
})
