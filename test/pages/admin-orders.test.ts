import { renderToFragment } from '@test/container'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { it as dictionary } from '@/i18n/admin/it'

import Orders from '@/pages/admin/ordini/index.astro'

const { listOrders } = vi.hoisted(() => ({ listOrders: vi.fn() }))

vi.mock('@/lib/auth/guard', () => ({
  requireRole: () =>
    Promise.resolve({ ok: true, user: { id: 'u1', email: 'a@example.test', name: 'Ada', role: 'staff' } }),
}))
vi.mock('@/lib/db/client', () => ({ getDb: () => ({}) }))
vi.mock('@/lib/db/orders', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/db/orders')>()),
  listOrders,
}))

const order = (id: string, over = {}) => ({
  id,
  number: 1000 + Number(id.slice(1)),
  status: 'preparing',
  createdAt: '2026-09-12T14:03:22.000Z',
  email: `${id}@example.test`,
  totalCents: 12_290,
  currency: 'EUR',
  carrierId: null,
  carrierName: null,
  carrierTrackingUrl: null,
  trackingCode: null,
  ...over,
})

const render = (query = '') =>
  renderToFragment(Orders, { request: new Request(`https://example.com/admin/ordini${query}`) })

const words = (text: string | null | undefined) => text?.replace(/\s+/g, ' ').trim()

beforeEach(() => {
  listOrders.mockResolvedValue([
    order('o2', { status: 'shipped', carrierName: 'BRT', trackingCode: 'BRT-9' }),
    order('o1'),
  ])
})

describe("l'elenco degli ordini", () => {
  it('elenca gli ordini in una tabella con un nome, con il link alla scheda, il totale e il tracking', async () => {
    const document = await render()
    const [shipped, preparing] = [...document.querySelectorAll('tbody tr')]
    const cells = [...(shipped?.querySelectorAll('td') ?? [])].map((cell) => words(cell.textContent))

    expect(listOrders).toHaveBeenLastCalledWith({}, null)
    expect(document.querySelector('[role="region"]')?.getAttribute('aria-label')).toBe(dictionary['admin.orders.title'])
    expect(shipped?.querySelector('a')?.getAttribute('href')).toBe('/admin/ordini/o2')
    expect(cells).toEqual([
      '1002',
      '12/09/2026, 16:03',
      'o2@example.test',
      '122,90 €',
      dictionary['admin.orders.statusShipped'],
      'BRT',
      'BRT-9',
    ])
    expect(preparing?.textContent).toContain(dictionary['admin.orders.statusPreparing'])
  })

  it('filtra per lo stato della query, e lo tiene scelto nel filtro', async () => {
    const document = await render('?stato=shipped')

    expect(listOrders).toHaveBeenLastCalledWith({}, 'shipped')
    expect(document.querySelector('select#stato option[selected]')?.getAttribute('value')).toBe('shipped')
    expect([...document.querySelectorAll('select#stato option')].map((option) => option.getAttribute('value'))).toEqual(
      ['', 'preparing', 'shipped', 'delivered'],
    )
  })

  it('ignora uno stato che non esiste e mostra tutti gli ordini', async () => {
    await render('?stato=boh')

    expect(listOrders).toHaveBeenLastCalledWith({}, null)
  })

  it('dice quando non ci sono ordini, e quando non ce ne sono nello stato scelto', async () => {
    listOrders.mockResolvedValue([])

    expect((await render('?stato=delivered')).body.textContent).toContain(dictionary['admin.orders.emptyStatus'])
    expect((await render()).body.textContent).toContain(dictionary['admin.orders.empty'])
  })

  it('segna la sezione degli ordini nella navigazione', async () => {
    const document = await render()

    expect(document.querySelector('nav [aria-current="page"]')?.getAttribute('href')).toBe('/admin/ordini')
  })
})
