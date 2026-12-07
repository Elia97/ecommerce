// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createAdminFormBinding, fieldChecked, fieldValue, isLocale, readData } from '@/components/admin/admin-form'

import { it as dictionary } from '@/i18n/admin/it'

vi.mock('astro:config/client', () => import('@test/helpers/second-locale').then((m) => m.twoLocaleConfig))

type Submit = (payload: unknown) => Promise<{ data?: { id: string }; error?: unknown }>

const FAILED = dictionary['admin.form.saveFailed']

function renderForm({ feedback = true, button = true } = {}): HTMLFormElement {
  document.body.innerHTML = `
    <form data-admin-form data-widget-id="w1">
      <input id="code" data-widget-field="code" value="  AB-1  " />
      <input id="published" type="checkbox" checked />
      ${feedback ? `<p data-form-feedback data-i18n-failed="${FAILED}"></p>` : ''}
      ${button ? '<button type="submit">Salva</button>' : ''}
    </form>`
  return document.querySelector('form') as HTMLFormElement
}

const payloadOf = (form: HTMLFormElement) => ({ code: fieldValue(form, '#code') })

function bind(submit: Submit, build: (form: HTMLFormElement) => unknown = payloadOf): void {
  createAdminFormBinding({ selector: '[data-admin-form]', buildPayload: build, submit, next: ({ id }) => `/w/${id}` })()
}

const feedback = (): HTMLElement => document.querySelector('[data-form-feedback]') as HTMLElement
const button = (): HTMLButtonElement => document.querySelector('button') as HTMLButtonElement
const submitForm = (form: HTMLFormElement): boolean =>
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))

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

describe('le letture del form del pannello', () => {
  it('legge una voce del dataset e risponde vuoto per una che manca', () => {
    const form = renderForm()

    expect([readData(form, 'widgetId'), readData(form, 'missing')]).toEqual(['w1', ''])
  })

  it('pulisce il valore di un campo e risponde vuoto per un campo che manca', () => {
    const form = renderForm()

    expect([fieldValue(form, '#code'), fieldValue(form, '#absent')]).toEqual(['AB-1', ''])
  })

  it('legge una casella spuntata, e una che manca come non spuntata', () => {
    const form = renderForm()

    expect([fieldChecked(form, '#published'), fieldChecked(form, '#absent')]).toEqual([true, false])
  })

  it('riconosce solo le lingue che il sito instrada', () => {
    expect([isLocale('it'), isLocale('en'), isLocale('fr'), isLocale(undefined)]).toEqual([true, true, false, false])
  })
})

describe("l'invio riuscito", () => {
  it('manda il payload costruito, ferma il bottone e va dove dice la configurazione', async () => {
    const form = renderForm()
    const submit = vi.fn<Submit>().mockResolvedValue({ data: { id: 'w9' } })
    bind(submit)

    expect(submitForm(form)).toBe(false)

    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/w/w9'))
    expect(submit).toHaveBeenCalledWith({ code: 'AB-1' })
    expect(button().disabled).toBe(true)
  })

  it('smette di ascoltare il form al cambio di pagina', () => {
    const form = renderForm()
    const submit = vi.fn<Submit>()
    bind(submit)

    document.dispatchEvent(new Event('astro:before-swap'))
    submitForm(form)

    expect(submit).not.toHaveBeenCalled()
  })
})

describe("l'invio fallito", () => {
  it('scrive il messaggio generico quando il server non risponde, e riabilita il bottone', async () => {
    const form = renderForm()
    bind(vi.fn<Submit>().mockRejectedValue(new Error('rete')))

    submitForm(form)

    await vi.waitFor(() => expect(feedback().textContent).toBe(FAILED))
    expect(button().disabled).toBe(false)
  })

  it('tratta una risposta senza dati come un fallimento', async () => {
    const form = renderForm()
    bind(vi.fn<Submit>().mockResolvedValue({}))

    submitForm(form)

    await vi.waitFor(() => expect(feedback().textContent).toBe(FAILED))
    expect(assign).not.toHaveBeenCalled()
  })

  it.each(['CONFLICT', 'NOT_FOUND'])('mostra il messaggio di un %s così come arriva', async (code) => {
    const form = renderForm()
    const refusal = Object.assign(new Error('Il codice è già in uso.'), { code })
    bind(vi.fn<Submit>().mockResolvedValue({ error: refusal }))

    submitForm(form)

    await vi.waitFor(() => expect(feedback().textContent).toBe('Il codice è già in uso.'))
  })

  it('fallisce anche quando costruire il payload solleva un errore', async () => {
    const form = renderForm()
    const submit = vi.fn<Submit>()
    bind(submit, () => {
      throw new Error('payload')
    })

    submitForm(form)

    await vi.waitFor(() => expect(feedback().textContent).toBe(FAILED))
    expect(submit).not.toHaveBeenCalled()
  })

  it('regge un form senza bottone di invio né riquadro del messaggio', async () => {
    const form = renderForm({ feedback: false, button: false })
    const submit = vi.fn<Submit>().mockResolvedValue({ error: new Error('rete') })
    bind(submit)

    submitForm(form)

    await vi.waitFor(() => expect(submit).toHaveBeenCalled())
    expect(form.querySelector('[data-form-feedback]')).toBeNull()
  })
})
