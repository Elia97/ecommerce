import { renderToFragment } from '@test/container'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { it as dictionary } from '@/i18n/admin/it'

import Products from '@/pages/admin/prodotti/index.astro'

const { listProducts } = vi.hoisted(() => ({ listProducts: vi.fn() }))

vi.mock('@/lib/auth/guard', () => ({
  requireRole: () =>
    Promise.resolve({ ok: true, user: { id: 'u1', email: 'a@example.test', name: 'Ada', role: 'staff' } }),
}))
vi.mock('@/lib/db/client', () => ({ getDb: () => ({}) }))
vi.mock('@/lib/db/products', () => ({ listProducts }))

const product = (id: string, locales: string[]) => ({
  id,
  code: `OG-${id}`,
  name: `Prodotto ${id}`,
  variantCount: 2,
  position: 0,
  isPublished: id === 'p1',
  locales,
})

const render = (query = '') =>
  renderToFragment(Products, { request: new Request(`https://example.com/admin/prodotti${query}`) })

const rows = (document: Awaited<ReturnType<typeof render>>) => [...document.querySelectorAll('tbody tr')]

beforeEach(() => {
  listProducts.mockResolvedValue([product('p1', ['it']), product('p2', [])])
})

describe("l'elenco dei prodotti", () => {
  it('elenca i prodotti in una tabella con un nome, con il link alla scheda e la pubblicazione', async () => {
    const document = await render()
    const [first, second] = rows(document)

    expect(document.querySelector('[role="region"]')?.getAttribute('aria-label')).toBe(
      dictionary['admin.products.title'],
    )
    expect(first?.querySelector('a')?.getAttribute('href')).toBe('/admin/prodotti/p1')
    expect(first?.textContent).toContain(dictionary['admin.products.publishedYes'])
    expect(second?.textContent).toContain(dictionary['admin.products.publishedNo'])
  })

  it('segna le lingue che mancano anche per chi non vede il colore', async () => {
    const [first, second] = rows(await render())

    expect(first?.querySelector('[data-locale-missing]')).toBeNull()
    expect(second?.querySelector('[data-locale-missing="it"]')?.textContent).toContain(
      dictionary['admin.localeTabs.missing'],
    )
  })

  it('con il filtro tiene solo i prodotti a cui manca una lingua', async () => {
    const document = await render('?lingue=mancanti')

    expect(rows(document).map((row) => row.querySelector('a')?.textContent?.trim())).toEqual(['OG-p2'])
    expect(document.querySelector('select#lingue option[selected]')?.getAttribute('value')).toBe('mancanti')
  })

  it('dice quando non ci sono prodotti, e quando non ce ne sono a cui manca una lingua', async () => {
    listProducts.mockResolvedValue([product('p1', ['it'])])

    expect((await render('?lingue=mancanti')).body.textContent).toContain(dictionary['admin.products.emptyMissing'])
    listProducts.mockResolvedValue([])
    expect((await render()).body.textContent).toContain(dictionary['admin.products.empty'])
  })
})
