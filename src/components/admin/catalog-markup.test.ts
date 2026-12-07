import { renderToFragment } from '@test/container'
import { describe, expect, it } from 'vitest'

import { it as dictionary } from '@/i18n/admin/it'

import NewCategoryForm from './new-category-form.astro'
import PageHeader from './page-header.astro'
import PriceListCard from './price-list-card.astro'
import PriceListForm from './price-list-form.astro'

const LIST = { id: 'l1', code: 'base', currency: 'EUR', isDefault: false, prices: 0, assignments: 0 }

const renderCard = (over = {}, total = 2) =>
  renderToFragment(PriceListCard, { props: { priceList: { ...LIST, ...over }, total } })

describe("l'intestazione di una pagina del pannello", () => {
  it('chiude le briciole sulla pagina corrente e titola con un h1', async () => {
    const document = await renderToFragment(PageHeader, {
      request: new Request('https://example.com/admin/prodotti/nuovo'),
      props: { title: 'Nuovo', trail: [{ name: 'Prodotti', url: '/admin/prodotti' }] },
    })

    expect(document.querySelector('h1')?.textContent?.trim()).toBe('Nuovo')
    expect(document.querySelector('a[href="/admin/prodotti"]')).not.toBeNull()
    expect(document.querySelector('[aria-current="page"]')?.textContent?.trim()).toBe('Nuovo')
  })
})

describe('il form di una categoria nuova', () => {
  it('chiede il codice con la sua regola, e la posizione', async () => {
    const form = (await renderToFragment(NewCategoryForm)).querySelector('form[data-new-category-form]')
    const code = form?.querySelector('[data-category-field="code"]')

    expect([code?.hasAttribute('required'), code?.hasAttribute('pattern')]).toEqual([true, true])
    expect(form?.querySelector(`#${code?.getAttribute('aria-describedby')}`)?.textContent).toBe(
      dictionary['admin.categories.codeRule'],
    )
    expect(form?.querySelector('[data-category-field="position"]')?.getAttribute('value')).toBe('0')
  })
})

describe('il form di un listino', () => {
  it('blocca la valuta di un listino che ha già prezzi, e lo dice', async () => {
    const currency = (
      await renderToFragment(PriceListForm, { props: { priceList: { ...LIST, prices: 3 } } })
    ).querySelector('[data-price-list-field="currency"]')

    expect(currency?.hasAttribute('readonly')).toBe(true)
    expect(currency?.getAttribute('aria-describedby')).toBe('price-list-currency-note-l1')
  })

  it('per un listino nuovo lascia la valuta libera e propone di crearlo', async () => {
    const form = (await renderToFragment(PriceListForm, { props: {} })).querySelector('form')

    expect(form?.hasAttribute('data-price-list-id')).toBe(false)
    expect(form?.querySelector('[data-price-list-field="currency"]')?.hasAttribute('readonly')).toBe(false)
    expect(form?.querySelector('button')?.textContent?.trim()).toBe(dictionary['admin.priceLists.create'])
  })
})

describe('la scheda di un listino', () => {
  it('offre di renderlo predefinito e di cancellarlo, con i bottoni legati al nome del listino', async () => {
    const document = await renderCard()
    const buttons = [
      ...document.querySelectorAll('[data-default-price-list-form] button, [data-delete-price-list-form] button'),
    ]

    expect(buttons).toHaveLength(2)
    expect(
      buttons.map((button) => document.getElementById(button.getAttribute('aria-describedby') ?? '')?.textContent),
    ).toEqual([expect.stringContaining('base'), expect.stringContaining('base')])
  })

  it('al posto della cancellazione dice che cosa la impedisce', async () => {
    const document = await renderCard({ isDefault: true, prices: 2 })

    expect(document.querySelector('[data-default-price-list-form]')).toBeNull()
    expect(document.querySelector('[data-delete-price-list-form]')).toBeNull()
    expect(document.body.textContent).toContain(dictionary['admin.priceLists.default'])
  })
})
