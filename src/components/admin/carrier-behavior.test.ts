// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  buildCarrierAddPayload,
  buildCarrierSavePayload,
  createCarrierAddBinding,
  createCarrierSaveBinding,
} from '@/components/admin/carrier-behavior'

const CARRIER = '00000000-0000-4000-8000-0000000000bb'

const TEMPLATE = 'https://corriere.example/traccia?spedizione={codice}'

function renderAddForm(): HTMLFormElement {
  document.body.innerHTML = `
    <form data-carrier-add-form>
      <input data-carrier-field="code" value=" brt " />
      <input data-carrier-field="name" value=" BRT " />
      <input data-carrier-field="trackingUrl" value=" ${TEMPLATE} " />
      <p data-form-feedback data-i18n-failed="Salvataggio non riuscito."></p>
      <button type="submit">Aggiungi il corriere</button>
    </form>`
  return document.querySelector('form') as HTMLFormElement
}

function renderSaveForm(): HTMLFormElement {
  document.body.innerHTML = `
    <form data-carrier-save-form data-carrier-id="${CARRIER}">
      <input data-carrier-field="name" value="SDA" />
      <input data-carrier-field="trackingUrl" value="" />
      <p data-form-feedback data-i18n-failed="Salvataggio non riuscito."></p>
      <button type="submit">Salva il corriere</button>
    </form>`
  return document.querySelector('form') as HTMLFormElement
}

function submitForm(form: HTMLFormElement): void {
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
}

const actionError = (code: string, message: string) => Object.assign(new Error(message), { code })

beforeEach(() => {
  vi.spyOn(window.location, 'assign').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
  document.dispatchEvent(new Event('astro:before-swap'))
  document.body.innerHTML = ''
})

describe('i payload dei corrieri', () => {
  it('il form di creazione porta codice, nome e indirizzo, puliti', () => {
    expect(buildCarrierAddPayload(renderAddForm())).toEqual({ code: 'brt', name: 'BRT', trackingUrl: TEMPLATE })
  })

  it('il form di modifica porta il corriere, nome e indirizzo, e non il codice', () => {
    expect(buildCarrierSavePayload(renderSaveForm())).toEqual({ id: CARRIER, name: 'SDA', trackingUrl: '' })
  })
})

describe('i form dei corrieri', () => {
  it.each([
    ['di creazione', renderAddForm, createCarrierAddBinding],
    ['di modifica', renderSaveForm, createCarrierSaveBinding],
  ])('il form %s torna ai corrieri segnati come salvati', async (_label, render, bind) => {
    const form = render()
    bind(vi.fn().mockResolvedValue({ data: { applied: true } }))()

    submitForm(form)

    await vi.waitFor(() => {
      expect(window.location.assign).toHaveBeenCalledWith('/admin/corrieri?salvato=1')
    })
  })

  it('il form di modifica torna ai corrieri con il conflitto quando il corriere non esiste più', async () => {
    const form = renderSaveForm()
    createCarrierSaveBinding(vi.fn().mockResolvedValue({ error: actionError('NOT_FOUND', 'Corriere non trovato.') }))()

    submitForm(form)

    await vi.waitFor(() => {
      expect(window.location.assign).toHaveBeenCalledWith('/admin/corrieri?conflitto=1')
    })
  })

  it('il form di modifica resta sulla pagina per un altro errore', async () => {
    const form = renderSaveForm()
    createCarrierSaveBinding(vi.fn().mockResolvedValue({ error: new Error('boom') }))()

    submitForm(form)

    await vi.waitFor(() => {
      expect(form.querySelector('[data-form-feedback]')?.textContent).toBe('Salvataggio non riuscito.')
    })
    expect(window.location.assign).not.toHaveBeenCalled()
  })

  it('il form di creazione mostra il messaggio di un codice già usato', async () => {
    const form = renderAddForm()
    createCarrierAddBinding(vi.fn().mockResolvedValue({ error: actionError('CONFLICT', 'Codice già in uso.') }))()

    submitForm(form)

    await vi.waitFor(() => {
      expect(form.querySelector('[data-form-feedback]')?.textContent).toBe('Codice già in uso.')
    })
    expect(window.location.assign).not.toHaveBeenCalled()
  })
})
