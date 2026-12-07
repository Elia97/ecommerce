import { renderToFragment } from '@test/container'
import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { it as dictionary } from '@/i18n/admin/it'

import Categories, { prerender as categoriesPrerender } from '@/pages/admin/categorie.astro'
import Index, { prerender as indexPrerender } from '@/pages/admin/index.astro'
import PriceLists, { prerender as priceListsPrerender } from '@/pages/admin/listini.astro'
import Product, { prerender as productPrerender } from '@/pages/admin/prodotti/[id].astro'
import Products, { prerender as productsPrerender } from '@/pages/admin/prodotti/index.astro'
import NewProduct, { prerender as newProductPrerender } from '@/pages/admin/prodotti/nuovo.astro'

const { requireRole, listCategories, listPriceLists, listPriceListUsage } = vi.hoisted(() => ({
  requireRole: vi.fn(),
  listCategories: vi.fn(),
  listPriceLists: vi.fn(),
  listPriceListUsage: vi.fn(),
}))

vi.mock('@/lib/auth/guard', () => ({ requireRole }))
vi.mock('@/lib/db/client', () => ({ getDb: () => ({}) }))
vi.mock('@/lib/db/categories', () => ({ listCategories }))
vi.mock('@/lib/db/price-lists', () => ({ listPriceLists, listPriceListUsage }))

const STAFF = { id: 'u1', email: 'ada@example.test', name: 'Ada', role: 'staff' }

const request = (path: string) => new Request(`https://example.com${path}`)

async function respond(page: Parameters<AstroContainer['renderToResponse']>[0], path: string) {
  const container = await AstroContainer.create()
  return container.renderToResponse(page, { request: request(path) })
}

beforeEach(() => {
  requireRole.mockResolvedValue({ ok: true, user: STAFF })
  listCategories.mockResolvedValue([])
  listPriceLists.mockResolvedValue([])
  listPriceListUsage.mockResolvedValue([])
})

describe('le pagine del pannello', () => {
  it.each([
    ['/admin', indexPrerender],
    ['/admin/prodotti', productsPrerender],
    ['/admin/prodotti/nuovo', newProductPrerender],
    ['/admin/prodotti/[id]', productPrerender],
    ['/admin/categorie', categoriesPrerender],
    ['/admin/listini', priceListsPrerender],
  ])('%s è resa a richiesta', (_path, prerender) => {
    expect(prerender).toBe(false)
  })

  it('/admin porta ai prodotti', async () => {
    const response = await respond(Index, '/admin')

    expect([response.status, response.headers.get('location')]).toEqual([302, '/admin/prodotti'])
  })

  it.each([
    ['/admin/prodotti', Products],
    ['/admin/prodotti/nuovo', NewProduct],
    ['/admin/prodotti/p1', Product],
    ['/admin/categorie', Categories],
    ['/admin/listini', PriceLists],
  ])('%s risponde con quello che dice la guardia a chi non è staff', async (path, page) => {
    requireRole.mockResolvedValueOnce({ ok: false, response: new Response(null, { status: 403 }) })

    const response = await respond(page, path)

    expect(response.status).toBe(403)
    expect(requireRole).toHaveBeenLastCalledWith(expect.any(Request), ['staff'])
  })
})

describe('il prodotto nuovo', () => {
  it('apre il form vuoto sotto le briciole dei prodotti', async () => {
    const document = await renderToFragment(NewProduct, { request: request('/admin/prodotti/nuovo') })

    expect(document.querySelector('h1')?.textContent?.trim()).toBe(dictionary['admin.products.new'])
    expect(document.querySelector('form[data-product-form]:not([data-product-id])')).not.toBeNull()
  })
})

describe('le categorie', () => {
  it('senza categorie lo dice, e offre comunque di crearne una', async () => {
    const document = await renderToFragment(Categories, { request: request('/admin/categorie') })

    expect(document.body.textContent).toContain(dictionary['admin.categories.empty'])
    expect(document.querySelector('form[data-new-category-form]')).not.toBeNull()
    expect(document.querySelector('form[data-category-form]')).toBeNull()
  })

  it('rende un form per categoria, e l’esito del salvataggio', async () => {
    listCategories.mockResolvedValueOnce([{ id: 'c1', code: 'belts', translations: [] }])

    const document = await renderToFragment(Categories, { request: request('/admin/categorie?salvato=1') })

    expect(document.querySelector('form[data-category-form]')?.getAttribute('data-category-id')).toBe('c1')
    expect(document.body.textContent).toContain(dictionary['admin.saved'])
  })
})

describe('i listini', () => {
  it('avvisa del conflitto e del listino predefinito che manca', async () => {
    listPriceLists.mockResolvedValueOnce([{ id: 'l1', code: 'base', currency: 'EUR', isDefault: false }])
    listPriceListUsage.mockResolvedValueOnce([{ id: 'l1', prices: 1, assignments: 0 }])

    const document = await renderToFragment(PriceLists, { request: request('/admin/listini?conflitto=1') })

    expect(document.body.textContent).toContain(dictionary['admin.priceLists.conflict'])
    expect(document.body.textContent).toContain(dictionary['admin.priceLists.noDefault'])
    expect(document.querySelectorAll('form[data-price-list-form]')).toHaveLength(2)
  })

  it('con il salvataggio riuscito lo dice, e senza listini propone solo di crearne uno', async () => {
    const document = await renderToFragment(PriceLists, { request: request('/admin/listini?salvato=1') })

    expect(document.body.textContent).toContain(dictionary['admin.saved'])
    expect(document.body.textContent).not.toContain(dictionary['admin.priceLists.noDefault'])
    expect(document.querySelectorAll('form[data-price-list-form]')).toHaveLength(1)
  })
})
