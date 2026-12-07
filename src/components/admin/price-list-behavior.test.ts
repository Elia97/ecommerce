// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  buildPriceListPayload,
  createDefaultPriceListBinding,
  createDeletePriceListBinding,
  createPriceListFormBinding,
} from '@/components/admin/price-list-behavior'

function render(marker: string, id = 'l1'): HTMLFormElement {
  document.body.innerHTML = `<form ${marker} ${id ? `data-price-list-id="${id}"` : ''}>
    <input data-price-list-field="code" value=" base " />
    <input data-price-list-field="currency" value="EUR" />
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

describe('il form di un listino', () => {
  it('legge codice e valuta, con l’id solo per un listino che esiste', () => {
    expect(buildPriceListPayload(render('data-price-list-form'))).toEqual({ id: 'l1', code: 'base', currency: 'EUR' })
    expect(buildPriceListPayload(render('data-price-list-form', '')).id).toBeUndefined()
  })

  it('torna ai listini con l’esito salvato, o con il conflitto quando non è stato applicato', async () => {
    const form = render('data-price-list-form')
    const submit = vi
      .fn()
      .mockResolvedValueOnce({ data: { applied: true } })
      .mockResolvedValueOnce({ data: { applied: false } })
    createPriceListFormBinding(submit)()

    form.requestSubmit()
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/admin/listini?salvato=1'))
    form.requestSubmit()
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/admin/listini?conflitto=1'))
  })
})

describe('le azioni su un listino', () => {
  it.each([
    ['data-default-price-list-form', createDefaultPriceListBinding],
    ['data-delete-price-list-form', createDeletePriceListBinding],
  ])('%s manda soltanto l’id del listino', async (marker, binding) => {
    const form = render(marker)
    const submit = vi.fn().mockResolvedValue({ data: { applied: true } })
    binding(submit)()

    form.requestSubmit()

    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/admin/listini?salvato=1'))
    expect(submit).toHaveBeenCalledWith({ id: 'l1' })
  })
})
