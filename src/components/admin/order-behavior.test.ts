// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  buildDeliveryPayload,
  buildShipmentPayload,
  createDeliveryFormBinding,
  createShipmentCorrectionBinding,
  createShipmentFormBinding,
} from '@/components/admin/order-behavior'

const ORDER = '00000000-0000-4000-8000-0000000000aa'
const SDA = '00000000-0000-4000-8000-0000000000bb'
const GLS = '00000000-0000-4000-8000-0000000000cc'

function renderShipmentForm(marker = 'data-shipment-form'): HTMLFormElement {
  document.body.innerHTML = `
    <form ${marker} data-order-id="${ORDER}">
      <select data-shipment-field="carrierId">
        <option value=""></option>
        <option value="${SDA}">SDA</option>
        <option value="${GLS}">GLS</option>
      </select>
      <input data-shipment-field="trackingCode" value="  GLS-42  " />
      <p data-form-feedback data-i18n-failed="Salvataggio non riuscito."></p>
      <button type="submit">Segna come spedito</button>
    </form>`
  const select = document.querySelector('select') as HTMLSelectElement
  select.value = GLS
  return document.querySelector('form') as HTMLFormElement
}

function renderDeliveryForm(): HTMLFormElement {
  document.body.innerHTML = `
    <form data-delivery-form data-order-id="${ORDER}">
      <p data-form-feedback data-i18n-failed="Salvataggio non riuscito."></p>
      <button type="submit">Segna come consegnato</button>
    </form>`
  return document.querySelector('form') as HTMLFormElement
}

function submitForm(form: HTMLFormElement): void {
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
}

beforeEach(() => {
  vi.spyOn(window.location, 'assign').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
  document.dispatchEvent(new Event('astro:before-swap'))
  document.body.innerHTML = ''
})

describe('i payload degli ordini', () => {
  it('la spedizione porta l’ordine del form, il corriere scelto e il codice senza gli spazi attorno', () => {
    expect(buildShipmentPayload(renderShipmentForm())).toEqual({
      orderId: ORDER,
      carrierId: GLS,
      trackingCode: 'GLS-42',
    })
  })

  it('la consegna porta soltanto l’ordine del form', () => {
    expect(buildDeliveryPayload(renderDeliveryForm())).toEqual({ orderId: ORDER })
  })
})

describe('i passi di stato dell’ordine', () => {
  it('tornano all’ordine segnato come salvato quando il passo è riuscito', async () => {
    const form = renderShipmentForm()
    const submit = vi.fn().mockResolvedValue({ data: { moved: true } })
    createShipmentFormBinding(submit)()

    submitForm(form)

    await vi.waitFor(() => {
      expect(window.location.assign).toHaveBeenCalledWith(`/admin/ordini/${ORDER}?salvato=1`)
    })
    expect(submit).toHaveBeenCalledWith({ orderId: ORDER, carrierId: GLS, trackingCode: 'GLS-42' })
  })

  it('tornano all’ordine con il conflitto quando un altro passo è arrivato prima', async () => {
    const form = renderDeliveryForm()
    createDeliveryFormBinding(vi.fn().mockResolvedValue({ data: { moved: false } }))()

    submitForm(form)

    await vi.waitFor(() => {
      expect(window.location.assign).toHaveBeenCalledWith(`/admin/ordini/${ORDER}?conflitto=1`)
    })
  })

  it('restano sulla pagina con il messaggio di salvataggio non riuscito quando l’azione fallisce', async () => {
    const form = renderDeliveryForm()
    createDeliveryFormBinding(vi.fn().mockResolvedValue({ error: new Error('NOT_FOUND') }))()

    submitForm(form)

    await vi.waitFor(() => {
      expect(form.querySelector('[data-form-feedback]')?.textContent).toBe('Salvataggio non riuscito.')
    })
    expect(window.location.assign).not.toHaveBeenCalled()
  })
})

describe('la correzione del tracking', () => {
  it.each([
    ['corrected', 'salvato'],
    ['unchanged', 'invariato'],
    ['stale', 'conflitto'],
  ] as const)('dopo una correzione che risponde %s torna all’ordine con ?%s', async (outcome, notice) => {
    const form = renderShipmentForm('data-shipment-correction-form')
    createShipmentCorrectionBinding(vi.fn().mockResolvedValue({ data: { outcome } }))()

    submitForm(form)

    await vi.waitFor(() => {
      expect(window.location.assign).toHaveBeenCalledWith(`/admin/ordini/${ORDER}?${notice}=1`)
    })
  })

  it('non si aggancia al form che spedisce, che ha la sua azione', async () => {
    const form = renderShipmentForm()
    const submit = vi.fn().mockResolvedValue({ data: { outcome: 'corrected' } })
    createShipmentCorrectionBinding(submit)()

    submitForm(form)

    await Promise.resolve()
    expect(submit).not.toHaveBeenCalled()
  })
})
