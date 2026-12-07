import { renderToFragment } from '@test/container'
import { describe, expect, it } from 'vitest'

import { buildBreadcrumbList } from '@/lib/seo/json-ld'

import { useTranslations } from '@/i18n/translate'

import Breadcrumb from './breadcrumb.astro'

const items = [
  { name: 'Home', url: '/' },
  { name: 'Services', url: '/services' },
  { name: 'Consulting', url: '/services/consulting' },
]

const render = (props: { prefetch?: boolean; separator?: 'chevron' | 'slash' } = {}) =>
  renderToFragment(Breadcrumb, { props: { items, ...props } })

describe('breadcrumb.astro', () => {
  it("è una navigazione con l'etichetta del dizionario e un link per ogni voce del percorso", async () => {
    const document = await render()

    expect(document.querySelector('nav')?.getAttribute('aria-label')).toBe(useTranslations()('a11y.breadcrumb'))
    expect([...document.querySelectorAll('ol > li > a')].map((link) => link.getAttribute('href'))).toEqual([
      '/',
      '/services',
      '/services/consulting',
    ])
  })

  it("segna come pagina corrente solo l'ultima voce", async () => {
    const document = await render()

    expect([...document.querySelectorAll('a')].map((link) => link.getAttribute('aria-current'))).toEqual([
      null,
      null,
      'page',
    ])
  })

  it('rende gli stessi nomi del BreadcrumbList costruito dallo stesso elenco', async () => {
    const document = await render()

    const rendered = [...document.querySelectorAll('a')].map((link) => link.textContent?.trim())
    expect(rendered).toEqual(buildBreadcrumbList(items).itemListElement.map(({ name }) => name))
  })

  it('senza la prop lascia i link al prefetch del sito', async () => {
    const document = await render()

    expect([...document.querySelectorAll('a')].map((link) => link.hasAttribute('data-astro-prefetch'))).toEqual([
      false,
      false,
      false,
    ])
  })

  it('con prefetch={false} toglie dal prefetch ogni link, compresa la voce corrente', async () => {
    const document = await render({ prefetch: false })

    expect([...document.querySelectorAll('a')].map((link) => link.getAttribute('data-astro-prefetch'))).toEqual([
      'false',
      'false',
      'false',
    ])
    expect(document.querySelector('nav')?.hasAttribute('prefetch')).toBe(false)
  })
})

describe('il separatore di breadcrumb.astro', () => {
  it('mette fra una voce e la successiva una freccia nascosta alle tecnologie assistive', async () => {
    const document = await render()

    const separators = [...document.querySelectorAll('li > :not(a)')]
    expect(separators.map((separator) => separator.tagName.toLowerCase())).toEqual(['svg', 'svg'])
    expect(separators.map((separator) => separator.getAttribute('aria-hidden'))).toEqual(['true', 'true'])
  })

  it('con separator="slash" disegna la barra in CSS, con il testo alternativo vuoto, al posto della freccia', async () => {
    const document = await render({ separator: 'slash' })

    const steps = [...document.querySelectorAll('li')]
    expect(steps.map((step) => step.className.includes("not-first:before:[content:'/'_/_'']"))).toEqual([
      true,
      true,
      true,
    ])
    expect(document.querySelector('svg')).toBeNull()
    expect(steps.map((step) => step.textContent?.trim())).toEqual(items.map(({ name }) => name))
  })
})
