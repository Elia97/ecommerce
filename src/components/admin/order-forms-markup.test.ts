import { renderToFragment } from '@test/container'
import { CARRIERS, PREPARING, SHIPPED, words } from '@test/helpers/admin-orders'
import { describe, expect, it } from 'vitest'

import type { OrderDetail } from '@/lib/db/orders'

import { it as dictionary } from '@/i18n/admin/it'

import OrderForms from './order-forms.astro'
import OrderShipmentForm from './order-shipment-form.astro'
import OrderTracking from './order-tracking.astro'

describe('il form della spedizione', () => {
  it('chiede corriere e codice, obbligatori, e prende il nome dal titolo della scheda', async () => {
    const document = await renderToFragment(OrderShipmentForm, { props: { orderId: 'o1', carriers: CARRIERS } })
    const form = document.querySelector('form[data-shipment-form]')
    const title = document.getElementById(form?.getAttribute('aria-labelledby') ?? '')

    expect(form?.getAttribute('data-order-id')).toBe('o1')
    expect(title?.textContent?.trim()).toBe(dictionary['admin.shipment.title'])
    expect(form?.querySelector('select[data-shipment-field="carrierId"]')?.hasAttribute('required')).toBe(true)
    expect(form?.querySelector('input[data-shipment-field="trackingCode"]')?.hasAttribute('required')).toBe(true)
    expect(form?.querySelector('[data-form-feedback]')?.getAttribute('data-i18n-failed')).toBe(
      dictionary['admin.form.saveFailed'],
    )
    expect(form?.querySelector('button[type="submit"]')?.textContent?.trim()).toBe(dictionary['admin.shipment.submit'])
  })

  it('corregge invece di spedire, con corriere e codice dell’ordine già scritti', async () => {
    const document = await renderToFragment(OrderShipmentForm, {
      props: { orderId: 'o1', carriers: CARRIERS, current: { carrierId: 'c2', trackingCode: 'BRT-9' } },
    })

    expect(document.querySelector('[data-shipment-form]')).toBeNull()
    expect(document.querySelector('[data-shipment-field="trackingCode"]')?.getAttribute('value')).toBe('BRT-9')
    expect(document.querySelector('select option[selected]')?.getAttribute('value')).toBe('c2')
    expect(document.querySelector('[data-shipment-correction-form] button[type="submit"]')?.textContent?.trim()).toBe(
      dictionary['admin.shipment.correctSubmit'],
    )
  })

  it('senza corrieri non offre il form e dice da dove si aggiungono', async () => {
    const document = await renderToFragment(OrderShipmentForm, { props: { orderId: 'o1', carriers: [] } })

    expect(document.querySelector('form')).toBeNull()
    expect(document.body.textContent).toContain(dictionary['admin.shipment.noCarrier'])
  })
})

describe('i form secondo lo stato dell’ordine', () => {
  const forms = async (order: OrderDetail) => {
    const document = await renderToFragment(OrderForms, { props: { order, carriers: CARRIERS } })
    return ['data-shipment-form', 'data-shipment-correction-form', 'data-delivery-form'].filter((marker) =>
      document.querySelector(`form[${marker}]`),
    )
  }

  it.each<[string, OrderDetail, string[]]>([
    ['preparing', PREPARING, ['data-shipment-form']],
    ['shipped', SHIPPED, ['data-shipment-correction-form', 'data-delivery-form']],
    ['delivered', { ...SHIPPED, status: 'delivered' }, []],
  ])('in %s offre soltanto i passi possibili', async (_status, order, expected) => {
    expect(await forms(order)).toEqual(expected)
  })
})

describe('il tracking dell’ordine', () => {
  it('apre il link del corriere in una nuova scheda, e lo dice a chi non vede', async () => {
    const document = await renderToFragment(OrderTracking, {
      props: { order: { ...SHIPPED, carrierTrackingUrl: 'https://brt.example/t?c={codice}' } },
    })
    const link = document.querySelector('[data-order-tracking] a')

    expect(link?.getAttribute('href')).toBe('https://brt.example/t?c=BRT%209')
    expect(link?.getAttribute('target')).toBe('_blank')
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer')
    expect(words(link?.textContent)).toBe(`BRT 9 ${dictionary['admin.orders.newTab']}`)
    expect(link?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    expect(document.body.textContent).toContain('BRT')
  })

  it('senza un indirizzo di tracking mostra il codice senza link', async () => {
    const document = await renderToFragment(OrderTracking, { props: { order: SHIPPED } })

    expect(document.querySelector('[data-order-tracking] a')).toBeNull()
    expect(document.querySelector('[data-order-tracking]')?.textContent).toContain('BRT 9')
  })

  it('non mostra niente per un ordine non ancora spedito', async () => {
    const document = await renderToFragment(OrderTracking, { props: { order: PREPARING } })

    expect(document.querySelector('[data-order-tracking]')).toBeNull()
  })
})
