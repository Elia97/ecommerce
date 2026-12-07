import { renderToFragment, renderToString } from '@test/container'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { it as dictionary } from '@/i18n/admin/it'

import Product from '@/pages/admin/prodotti/[id].astro'

const { getProduct, readProductTab } = vi.hoisted(() => ({ getProduct: vi.fn(), readProductTab: vi.fn() }))

vi.mock('@/lib/auth/guard', () => ({
  requireRole: () =>
    Promise.resolve({ ok: true, user: { id: 'u1', email: 'a@example.test', name: 'Ada', role: 'staff' } }),
}))
vi.mock('@/lib/db/client', () => ({ getDb: () => ({}) }))
vi.mock('@/lib/db/products', () => ({ getProduct }))
vi.mock('@/lib/admin/product-tab-data', () => ({ readProductTab }))

const PRODUCT = { id: 'p1', code: 'OG-1', position: 0, isPublished: false, translations: [] }
const LIST = { id: 'l1', code: 'base', currency: 'EUR', isDefault: true }
const GRID = {
  sizes: [],
  colors: [],
  cells: [{ variantId: 'v1', sizeId: null, colorId: null, sku: '', amountCents: null }],
}

const render = (query = '') =>
  renderToFragment(Product, {
    request: new Request(`https://example.com/admin/prodotti/p1${query}`),
    params: { id: 'p1' },
  })

beforeEach(() => {
  getProduct.mockResolvedValue(PRODUCT)
})

describe('la scheda di un prodotto', () => {
  it('risponde 404 a un prodotto che non esiste', async () => {
    getProduct.mockResolvedValueOnce(null)

    const html = await renderToString(Product, {
      request: new Request('https://example.com/admin/prodotti/x'),
      params: { id: 'x' },
    })

    expect(html).toBe(dictionary['admin.products.notFound'])
  })

  it('apre la scheda dati quando la query non ne nomina una valida, con l’esito del salvataggio', async () => {
    readProductTab.mockResolvedValueOnce({ tab: 'data' })

    const document = await render('?scheda=boh&salvato=1')

    expect(readProductTab).toHaveBeenLastCalledWith({}, 'p1', 'data', null)
    expect(document.querySelector('form[data-product-form]')?.getAttribute('data-product-id')).toBe('p1')
    expect(document.body.textContent).toContain(dictionary['admin.saved'])
    expect(document.querySelector('nav [aria-current="page"]')?.getAttribute('href')).toBe('/admin/prodotti/p1')
  })

  it.each([
    ['categories', { choices: [], linked: [] }, 'form[data-product-categories-form]'],
    ['axes', { sizes: [{ id: 's', code: 'S' }], colors: [] }, 'form[data-axes-form]'],
    ['measurements', { sizes: [], measurements: [] }, 'form[data-measurements-form]'],
  ])('rende la scheda %s', async (tab, view, selector) => {
    readProductTab.mockResolvedValueOnce({ tab, ...view })

    const document = await render(`?scheda=${tab}`)

    expect(document.querySelector(selector)?.getAttribute('data-product-id')).toBe('p1')
  })
})

describe('la scheda dei prezzi', () => {
  it('rende la griglia del listino scelto, con la scelta del listino che resta sulla scheda', async () => {
    readProductTab.mockResolvedValueOnce({ tab: 'prices', priceLists: [LIST], priceList: LIST, grid: GRID })

    const document = await render('?scheda=prices&listino=base')

    expect(readProductTab).toHaveBeenLastCalledWith({}, 'p1', 'prices', 'base')
    expect(document.querySelector('[data-product-grid]')?.getAttribute('data-price-list-id')).toBe('l1')
    expect(document.querySelector('input[type="hidden"][name="scheda"]')?.getAttribute('value')).toBe('prices')
    expect(document.querySelector('label[for="listino"]')).not.toBeNull()
  })

  it('senza listini dice che ne serve uno', async () => {
    readProductTab.mockResolvedValueOnce({ tab: 'prices', priceLists: [], priceList: undefined, grid: undefined })

    const document = await render('?scheda=prices')

    expect(document.body.textContent).toContain(dictionary['admin.products.noPriceList'])
    expect(document.querySelector('[data-product-grid]')).toBeNull()
  })
})
