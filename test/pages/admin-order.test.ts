import { renderToFragment, renderToString } from '@test/container'
import { CARRIERS, PREPARING, SHIPPED } from '@test/helpers/admin-orders'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { it as dictionary } from '@/i18n/admin/it'

import Order from '@/pages/admin/ordini/[id].astro'

const { getOrder, listCarriers, listOrderTransitions } = vi.hoisted(() => ({
  getOrder: vi.fn(),
  listCarriers: vi.fn(),
  listOrderTransitions: vi.fn(),
}))

vi.mock('@/lib/auth/guard', () => ({
  requireRole: () =>
    Promise.resolve({ ok: true, user: { id: 'u1', email: 'a@example.test', name: 'Ada', role: 'staff' } }),
}))
vi.mock('@/lib/db/client', () => ({ getDb: () => ({}) }))
vi.mock('@/lib/db/orders', () => ({ getOrder }))
vi.mock('@/lib/db/carriers', () => ({ listCarriers }))
vi.mock('@/lib/db/order-transitions', () => ({ listOrderTransitions }))

const SHIPPED_WITH_LINK = { ...SHIPPED, carrierTrackingUrl: 'https://brt.example/t?c={codice}' }

const render = (query = '') =>
  renderToFragment(Order, {
    request: new Request(`https://example.com/admin/ordini/o1${query}`),
    params: { id: 'o1' },
  })

beforeEach(() => {
  getOrder.mockResolvedValue(PREPARING)
  listCarriers.mockResolvedValue(CARRIERS)
  listOrderTransitions.mockResolvedValue([])
})

describe('la scheda di un ordine', () => {
  it('risponde 404 a un ordine che non esiste', async () => {
    getOrder.mockResolvedValueOnce(null)

    const html = await renderToString(Order, {
      request: new Request('https://example.com/admin/ordini/x'),
      params: { id: 'x' },
    })

    expect(html).toBe(dictionary['admin.orders.notFound'])
  })

  it('titola con il numero, e dice stato e data sotto il titolo', async () => {
    const document = await render()

    expect(getOrder).toHaveBeenLastCalledWith({}, 'o1')
    expect(listOrderTransitions).toHaveBeenLastCalledWith({}, 'o1')
    expect(document.querySelector('h1')?.textContent?.trim()).toBe('Ordine 1042')
    expect(document.querySelector('title')?.textContent).toContain('Ordine 1042')
    expect(document.querySelector('main header')?.textContent).toContain(dictionary['admin.orders.statusPreparing'])
    expect(document.body.textContent).toContain('creato il 12/09/2026, 16:03')
    expect(document.querySelector('nav [aria-current="true"]')?.getAttribute('href')).toBe('/admin/ordini')
  })

  it('in preparazione offre la spedizione, e né la correzione né la consegna', async () => {
    const document = await render()

    expect(document.querySelector('form[data-shipment-form]')?.getAttribute('data-order-id')).toBe('o1')
    expect(document.querySelector('form[data-shipment-correction-form]')).toBeNull()
    expect(document.querySelector('form[data-delivery-form]')).toBeNull()
    expect(document.querySelector('[data-order-tracking]')).toBeNull()
  })

  it('spedito mostra il tracking con il link e offre la correzione e la consegna', async () => {
    getOrder.mockResolvedValue(SHIPPED_WITH_LINK)

    const document = await render()

    expect(document.querySelector('[data-order-tracking] a')?.getAttribute('href')).toBe(
      'https://brt.example/t?c=BRT%209',
    )
    expect(document.querySelector('form[data-shipment-form]')).toBeNull()
    expect(document.querySelector('form[data-shipment-correction-form]')).not.toBeNull()
    expect(document.querySelector('form[data-delivery-form]')).not.toBeNull()
  })
})

describe('il contenuto e gli avvisi della scheda', () => {
  it('mostra cliente, righe e storico', async () => {
    listOrderTransitions.mockResolvedValue([
      {
        fromStatus: 'preparing',
        toStatus: 'shipped',
        createdAt: '2026-11-03T10:00:00.000Z',
        actorName: null,
        actorEmail: null,
      },
    ])

    const document = await render()

    expect(document.querySelector('[data-order-customer]')?.textContent).toContain('ada@example.test')
    expect(document.querySelector('[data-order-lines]')?.textContent).toContain('Giacca')
    expect(document.body.textContent).toContain(dictionary['admin.orders.actorUnknown'])
  })

  it.each([
    ['salvato', 'admin.saved'],
    ['invariato', 'admin.orders.unchanged'],
    ['conflitto', 'admin.orders.conflict'],
  ] as const)('con ?%s mostra il suo avviso', async (notice, key) => {
    const document = await render(`?${notice}=1`)

    expect(document.body.textContent).toContain(dictionary[key])
  })

  it('senza avvisi nella query non ne mostra nessuno', async () => {
    const text = (await render()).body.textContent

    expect(text).not.toContain(dictionary['admin.saved'])
    expect(text).not.toContain(dictionary['admin.orders.unchanged'])
    expect(text).not.toContain(dictionary['admin.orders.conflict'])
  })
})
