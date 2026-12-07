import { renderToFragment } from '@test/container'
import { describe, expect, it } from 'vitest'

import { it as dictionary } from '@/i18n/admin/it'

import LocaleTabs from './locale-tabs.astro'
import ProductForm from './product-form.astro'
import ProductTabBar from './product-tab-bar.astro'

const PRODUCT = {
  id: 'p1',
  code: 'OG-1',
  position: 2,
  isPublished: true,
  translations: [{ locale: 'it' as const, name: 'Zaino', summary: null, description: 'Lungo', slug: 'zaino' }],
}

describe('le schede delle lingue', () => {
  it('rende una lista di schede con la prima selezionata e raggiungibile', async () => {
    const document = await renderToFragment(LocaleTabs, { props: { prefix: 'product' } })
    const list = document.querySelector('[role="tablist"]')
    const tab = list?.querySelector('[role="tab"]')

    expect(list?.getAttribute('aria-label')).toBe(dictionary['admin.localeTabs.label'])
    expect([
      tab?.id,
      tab?.getAttribute('type'),
      tab?.getAttribute('aria-selected'),
      tab?.getAttribute('tabindex'),
    ]).toEqual(['product-tab-it', 'button', 'true', '0'])
    expect(tab?.querySelector('[data-locale-invalid]')?.hasAttribute('hidden')).toBe(true)
  })
})

describe('il form della scheda dati', () => {
  it('per un prodotto nuovo chiede codice e nome, senza la casella di pubblicazione', async () => {
    const form = (await renderToFragment(ProductForm, { props: {} })).querySelector('form[data-product-form]')

    expect(form?.hasAttribute('data-product-id')).toBe(false)
    expect(form?.querySelector('[data-product-field="code"]')?.hasAttribute('required')).toBe(true)
    expect(form?.querySelector('[data-product-field="isPublished"]')).toBeNull()
    expect(form?.querySelector('[data-locale-field="name"]')?.hasAttribute('data-locale-required')).toBe(true)
    expect(form?.querySelector('[data-form-feedback]')?.getAttribute('role')).toBe('alert')
  })

  it('per un prodotto esistente riporta i valori salvati e la pubblicazione', async () => {
    const form = (await renderToFragment(ProductForm, { props: { product: PRODUCT } })).querySelector('form')
    const value = (selector: string) => form?.querySelector(selector)?.getAttribute('value')

    expect(form?.getAttribute('data-product-id')).toBe('p1')
    expect([value('[data-product-field="code"]'), value('[data-product-field="position"]')]).toEqual(['OG-1', '2'])
    expect(form?.querySelector('[data-product-field="isPublished"]')?.hasAttribute('checked')).toBe(true)
    expect(value('[data-locale-field="slug"]')).toBe('zaino')
    expect(form?.querySelector('[data-locale-field="description"]')?.textContent).toBe('Lungo')
  })

  it('lega ogni campo alla sua etichetta', async () => {
    const document = await renderToFragment(ProductForm, { props: { product: PRODUCT } })
    const controls = [...document.querySelectorAll('input:not([type="hidden"]), textarea')]

    expect(controls.length).toBeGreaterThan(0)
    expect(controls.filter((control) => document.querySelector(`label[for="${control.id}"]`) === null)).toEqual([])
  })
})

describe('la barra delle schede del prodotto', () => {
  it('rende cinque link alle schede, con la corrente segnata come pagina', async () => {
    const nav = (
      await renderToFragment(ProductTabBar, { props: { productId: 'p1', current: 'prices' } })
    ).querySelector('nav')
    const links = [...(nav?.querySelectorAll('a') ?? [])]

    expect(nav?.getAttribute('aria-label')).toBe(dictionary['admin.productTabs.label'])
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/admin/prodotti/p1',
      '/admin/prodotti/p1?scheda=categories',
      '/admin/prodotti/p1?scheda=axes',
      '/admin/prodotti/p1?scheda=measurements',
      '/admin/prodotti/p1?scheda=prices',
    ])
    expect(links.map((link) => link.getAttribute('aria-current'))).toEqual([null, null, null, null, 'page'])
  })
})
