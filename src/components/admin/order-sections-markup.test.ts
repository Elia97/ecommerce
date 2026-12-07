import { renderToFragment } from '@test/container'
import { PREPARING, SHIP_TO, words } from '@test/helpers/admin-orders'
import { describe, expect, it } from 'vitest'

import { it as dictionary } from '@/i18n/admin/it'

import OrderCustomer from './order-customer.astro'
import OrderLines from './order-lines.astro'
import OrderTransitions from './order-transitions.astro'

describe('il cliente dell’ordine', () => {
  it('dà contatti, lingua e indirizzo di spedizione, e la fatturazione uguale quando manca', async () => {
    const document = await renderToFragment(OrderCustomer, { props: { order: PREPARING } })
    const section = document.querySelector('[data-order-customer]')

    expect(section?.querySelector('a[href="mailto:ada@example.test"]')).not.toBeNull()
    expect(section?.querySelector('a[href="tel:+39 02 1234567"]')).not.toBeNull()
    expect(section?.querySelector('dd[lang="it"]')?.textContent?.trim()).toBe('Italiano')
    expect(words(section?.textContent)).toContain('Ada Lovelace')
    expect(words(section?.textContent)).toContain('20100 Milano MI')
    expect(section?.textContent).toContain(dictionary['admin.orders.billSame'])
  })

  it('mostra l’indirizzo di fatturazione quando è diverso, e niente telefono quando manca', async () => {
    const billTo = { ...SHIP_TO, firstName: 'Charles', lastName: 'Babbage' }
    const document = await renderToFragment(OrderCustomer, { props: { order: { ...PREPARING, phone: null, billTo } } })
    const section = document.querySelector('[data-order-customer]')

    expect(section?.textContent).toContain('Charles Babbage')
    expect(section?.textContent).not.toContain(dictionary['admin.orders.billSame'])
    expect(section?.textContent).not.toContain(dictionary['admin.orders.phone'])
  })
})

describe('le righe dell’ordine', () => {
  it('elenca gli articoli in una tabella con un nome, e merce, spedizione e totale nella valuta dell’ordine', async () => {
    const document = await renderToFragment(OrderLines, { props: { order: PREPARING } })
    const cells = [...document.querySelectorAll('tbody td')].map((cell) => words(cell.textContent))
    const amounts = [...document.querySelectorAll('[data-order-amounts] dd')].map((dd) => words(dd.textContent))

    expect(document.querySelector('[role="region"]')?.getAttribute('aria-label')).toBe(dictionary['admin.orders.lines'])
    expect(cells).toEqual(['OG-1-M', 'Giacca', '2', '56,50 €'])
    expect(amounts).toEqual(['113,00 €', '9,90 €', '122,90 €'])
  })
})

describe('lo storico dell’ordine', () => {
  const step = { fromStatus: 'preparing', toStatus: 'shipped', createdAt: '2026-11-03T10:00:00.000Z' } as const

  it('dice chi ha fatto il passo, e «fuori dal pannello» per quello senza persona', async () => {
    const document = await renderToFragment(OrderTransitions, {
      props: {
        transitions: [
          { ...step, actorName: 'Giulia', actorEmail: 'giulia@example.test' },
          { ...step, fromStatus: 'shipped', toStatus: 'delivered', actorName: null, actorEmail: null },
        ],
      },
    })
    const items = [...document.querySelectorAll('li')].map((item) => words(item.textContent))

    expect(items[0]).toBe('In preparazione → Spedito · 03/11/2026, 11:00 · Giulia (giulia@example.test)')
    expect(items[1]).toContain(`Spedito → Consegnato`)
    expect(items[1]).toContain(dictionary['admin.orders.actorUnknown'])
    expect(document.querySelector('li time')?.getAttribute('datetime')).toBe(step.createdAt)
  })

  it('dice quando non ci sono ancora passi', async () => {
    const document = await renderToFragment(OrderTransitions, { props: { transitions: [] } })

    expect(document.querySelector('ol')).toBeNull()
    expect(document.body.textContent).toContain(dictionary['admin.orders.noHistory'])
  })
})
