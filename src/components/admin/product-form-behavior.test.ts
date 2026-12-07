// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  buildAxesPayload,
  buildProductPayload,
  createAxesFormBinding,
  createProductFormBinding,
} from '@/components/admin/product-form-behavior'

vi.mock('astro:config/client', () => import('@test/helpers/second-locale').then((m) => m.twoLocaleConfig))

const text = (field: string, value: string) => `<input data-locale-field="${field}" value="${value}" />`

const block = (locale: string, fields: string, saved = false) =>
  `<fieldset data-locale-block data-locale="${locale}" ${saved ? 'data-saved' : ''}>${fields}</fieldset>`

function renderProduct(id = 'p1'): HTMLFormElement {
  document.body.innerHTML = `<form data-product-form ${id ? `data-product-id="${id}"` : ''}>
    <input data-product-field="code" value=" OG-1 " />
    <input data-product-field="position" value="3" />
    <input type="checkbox" data-product-field="isPublished" checked />
    ${block('it', `${text('name', 'Zaino')}${text('summary', 'Breve')}${text('description', '')}${text('slug', '')}`)}
    ${block('en', `${text('name', '')}${text('summary', '')}`)}
    ${block('fr', text('name', 'Sac'))}
    <button type="submit">Salva</button>
  </form>`
  return document.querySelector('form') as HTMLFormElement
}

function renderAxes(): HTMLFormElement {
  document.body.innerHTML = `<form data-axes-form data-product-id="p1" data-product-code="OG-1">
    <textarea data-axis-field="sizes">S, M
M;L</textarea>
    <textarea data-axis-field="colors"></textarea>
    <button type="submit">Salva</button>
  </form>`
  return document.querySelector('form') as HTMLFormElement
}

const assign = vi.fn<(url: string | URL) => void>()

beforeEach(() => {
  assign.mockReset()
  vi.spyOn(window.location, 'assign').mockImplementation(assign)
})

afterEach(() => {
  vi.restoreAllMocks()
  document.dispatchEvent(new Event('astro:before-swap'))
  document.body.innerHTML = ''
})

describe('il payload della scheda dati', () => {
  it('raccoglie i campi del prodotto e una traduzione per ogni lingua instradata con almeno un testo', () => {
    expect(buildProductPayload(renderProduct())).toEqual({
      id: 'p1',
      code: 'OG-1',
      position: 3,
      isPublished: true,
      translations: [{ locale: 'it', name: 'Zaino', summary: 'Breve', description: '', slug: '' }],
    })
  })

  it('manda vuota una lingua già salvata e poi svuotata, che il server rifiuta invece di tenerla', () => {
    const form = renderProduct()
    form.querySelector('[data-locale="en"]')?.setAttribute('data-saved', '')
    expect(buildProductPayload(form).translations).toContainEqual({
      locale: 'en',
      name: '',
      summary: '',
      description: '',
      slug: '',
    })
  })

  it('lascia senza id un prodotto nuovo', () => {
    expect(buildProductPayload(renderProduct('')).id).toBeUndefined()
  })
})

describe('il payload delle taglie e dei colori', () => {
  it('legge i codici divisi da virgole, punti e virgola o a capo, senza ripetizioni', () => {
    expect(buildAxesPayload(renderAxes())).toEqual({
      productId: 'p1',
      productCode: 'OG-1',
      sizes: ['S', 'M', 'L'],
      colors: [],
    })
  })
})

describe('dove porta il salvataggio', () => {
  it('apre la scheda dati del prodotto salvato', async () => {
    const form = renderProduct('')
    createProductFormBinding(vi.fn().mockResolvedValue({ data: { id: 'p9' } }))()

    form.requestSubmit()

    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/admin/prodotti/p9?salvato=1'))
  })

  it('torna alla scheda delle taglie e dei colori', async () => {
    const form = renderAxes()
    createAxesFormBinding(vi.fn().mockResolvedValue({ data: { created: 2 } }))()

    form.requestSubmit()

    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/admin/prodotti/p1?scheda=axes&salvato=1'))
  })
})
