import { renderToFragment } from '@test/container'
import { describe, expect, it, vi } from 'vitest'

import { useTranslations } from '@/i18n/translate'

import Header from './header.astro'

vi.mock('astro:config/client', async () => {
  const { DEFAULT_LOCALE } = await import('@/lib/site')
  return { i18n: { defaultLocale: DEFAULT_LOCALE, locales: [DEFAULT_LOCALE] } }
})

describe('header.astro', () => {
  it.each([
    { nav: 'header', selector: 'header nav' },
    { nav: 'mobile', selector: '#mobile-nav nav' },
  ])('marca come pagina corrente solo la voce della pagina aperta, nella nav $nav', async ({ selector }) => {
    const document = await renderToFragment(Header, { request: new Request('https://example.com/contatti') })

    const marked = [...document.querySelectorAll(`${selector} a[aria-current]`)].map((link) => [
      link.getAttribute('href'),
      link.getAttribute('aria-current'),
    ])
    expect(marked).toEqual([['/contatti', 'page']])
  })

  it.each(['header a', '#mobile-nav-title'])(
    'il marchio in %s prende la tipografia da type-wordmark',
    async (selector) => {
      const document = await renderToFragment(Header, { request: new Request('https://example.com/') })
      const classes = document.querySelector(selector)?.getAttribute('class')?.split(' ') ?? []

      expect(classes).toContain('type-wordmark')
      expect(classes.filter((name) => /^(?:font-|tracking-|text-(?:sm|base|lg|\d?xl)$)/.test(name))).toEqual([])
    },
  )

  it('le voci del menu mobile prendono il corpo da nav-link-mobile-size', async () => {
    const document = await renderToFragment(Header, { request: new Request('https://example.com/') })
    const links = [...document.querySelectorAll('#mobile-nav nav a.border-b')]

    expect(links.length).toBeGreaterThan(0)
    expect(links.every((link) => link.classList.contains('nav-link-mobile-size'))).toBe(true)
  })

  it("con una lingua sola non rende il selettore, né nell'header né nella nav mobile", async () => {
    const document = await renderToFragment(Header, { request: new Request('https://example.com/contatti') })

    expect(document.querySelector(`nav[aria-label="${useTranslations()('a11y.languageNav')}"]`)).toBeNull()
  })
})
