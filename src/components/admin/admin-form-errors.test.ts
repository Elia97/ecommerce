// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createAdminFormBinding, fieldValue, readFrom } from '@/components/admin/admin-form'

import { it as dictionary } from '@/i18n/admin/it'

vi.mock('astro:config/client', () => import('@test/helpers/second-locale').then((m) => m.twoLocaleConfig))

type Issue = { path: PropertyKey[]; message: string; code?: string }

const FAILED = dictionary['admin.form.saveFailed']

const tab = (locale: string) =>
  `<button type="button" role="tab" data-locale-tab="${locale}"><span data-locale-invalid hidden></span></button>`

const block = (
  locale: string,
) => `<fieldset data-locale-block data-locale="${locale}" ${locale === 'it' ? '' : 'hidden'}>
  <div role="group"><input id="name-${locale}" data-locale-field="name" aria-describedby="name-${locale}-hint" />
    <p id="name-${locale}-hint"></p></div>
  <details><div role="group"><input id="slug-${locale}" data-locale-field="slug" /></div></details>
</fieldset>`

function render(): HTMLFormElement {
  document.body.innerHTML = `<form data-admin-form>
    <div role="tablist" data-locale-tabs>${tab('it')}${tab('en')}</div>
    <div role="group"><input id="published" type="checkbox" data-widget-field="isPublished" />
      <div><label for="published">Pubblicato</label></div></div>
    <input id="bare" data-widget-field="bare" />
    ${block('it')}${block('en')}
    <p data-form-feedback data-i18n-failed="${FAILED}"></p>
  </form>`
  return document.querySelector('form') as HTMLFormElement
}

function failWith(...answers: Issue[][]): HTMLFormElement {
  const form = render()
  const submit = vi.fn()
  for (const issues of answers) {
    submit.mockResolvedValueOnce({ error: { type: 'AstroActionInputError', issues, fields: {} } })
  }
  submit.mockResolvedValue({ error: new Error('rete') })
  createAdminFormBinding({
    selector: '[data-admin-form]',
    buildPayload: (each) => ({
      code: 'AB',
      rows: [{ name: '' }],
      translations: [...each.querySelectorAll<HTMLElement>('[data-locale-block]')].map((one) =>
        readFrom(one, { name: fieldValue(one, '[data-locale-field="name"]') }),
      ),
    }),
    submit,
    next: () => '/',
  })()
  form.dispatchEvent(new Event('submit', { cancelable: true }))
  return form
}

const control = (id: string) => document.getElementById(id) as HTMLInputElement
const feedback = () => (document.querySelector('[data-form-feedback]') as HTMLElement).textContent
const describedBy = (id: string) => control(id).getAttribute('aria-describedby')
const errorOf = (id: string) =>
  describedBy(id)
    ?.split(' ')
    .map((each) => document.getElementById(each))
    .find((each) => each?.hasAttribute('data-admin-field-error'))?.textContent
const visible = () => [...document.querySelectorAll<HTMLElement>('[data-locale-block]')].filter((one) => !one.hidden)
const marked = () =>
  [...document.querySelectorAll<HTMLElement>('[data-locale-tab]')].filter(
    (one) => one.querySelector<HTMLElement>('[data-locale-invalid]')?.hidden === false,
  )
const localesOf = (elements: HTMLElement[]) => elements.map((one) => one.dataset.locale ?? one.dataset.localeTab)

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
  document.dispatchEvent(new Event('astro:before-swap'))
  document.body.innerHTML = ''
})

describe('gli errori sui campi di una lingua', () => {
  it('scrive il messaggio sul campo della lingua che il payload indica, e porta lì la scheda', async () => {
    failWith([{ path: ['translations', 1, 'name'], message: 'Vuoto.' }])

    await vi.waitFor(() => expect(errorOf('name-en')).toBe('Vuoto.'))
    expect(control('name-en').getAttribute('aria-invalid')).toBe('true')
    expect(describedBy('name-en')?.split(' ')[0]).toBe('name-en-hint')
    expect([localesOf(visible()), localesOf(marked()), document.activeElement?.id]).toEqual([['en'], ['en'], 'name-en'])
    expect(feedback()).toBe('')
  })

  it('apre le opzioni avanzate che nascondono il campo', async () => {
    failWith([
      { path: ['translations', 0, 'slug'], message: 'Slug.' },
      { path: ['translations', 1, 'slug'], message: 'Slug.' },
    ])

    await vi.waitFor(() => expect(errorOf('slug-it')).toBe('Slug.'))
    expect(['slug-it', 'slug-en'].map((id) => control(id).closest('details')?.open)).toEqual([true, true])
  })
})

describe('gli errori sui campi fuori dalle lingue', () => {
  it('scrive il messaggio di una casella accanto alla sua etichetta, e uno di un campo fuori da un gruppo subito dopo', async () => {
    failWith([
      { path: ['isPublished'], message: 'Casella.' },
      { path: ['bare'], message: 'Nudo.' },
      { path: ['bare'], message: 'Secondo.' },
    ])

    await vi.waitFor(() => expect(errorOf('published')).toBe('Casella.'))
    expect(control('published').nextElementSibling?.querySelector('[data-admin-field-error]')).not.toBeNull()
    expect(control('bare').nextElementSibling?.textContent).toBe('Nudo.')
    expect(document.querySelectorAll('[data-admin-field-error]')).toHaveLength(2)
    expect([localesOf(visible()), marked()]).toEqual([['it'], []])
  })

  it('al tentativo dopo toglie i messaggi e le marcature di prima', async () => {
    const form = failWith([
      { path: ['translations', 1, 'name'], message: 'Vuoto.' },
      { path: ['bare'], message: 'Nudo.' },
    ])
    await vi.waitFor(() => expect(errorOf('bare')).toBe('Nudo.'))

    form.dispatchEvent(new Event('submit', { cancelable: true }))

    await vi.waitFor(() => expect(feedback()).toBe(FAILED))
    expect(document.querySelectorAll('[data-admin-field-error]')).toHaveLength(0)
    expect([describedBy('bare'), describedBy('name-en')]).toEqual([null, 'name-en-hint'])
    expect([control('name-en').hasAttribute('aria-invalid'), marked()]).toEqual([false, []])
  })
})

describe('i messaggi che non nominano un campo', () => {
  it('tiene per il form i messaggi scritti da noi, e il generico per gli altri', async () => {
    const form = failWith(
      [{ path: ['translations'], message: 'Nostro.', code: 'custom' }],
      [{ path: ['translations'], message: 'Too small', code: 'too_small' }],
      [],
    )
    await vi.waitFor(() => expect(feedback()).toBe('Nostro.'))

    for (const _ of [1, 2]) {
      ;(document.querySelector('[data-form-feedback]') as HTMLElement).textContent = ''
      form.dispatchEvent(new Event('submit', { cancelable: true }))
      await vi.waitFor(() => expect(feedback()).toBe(FAILED))
    }
  })

  it.each([
    ['finisce su un indice', ['translations', 0]],
    ['passa oltre un testo', ['code', 0, 'name']],
    ['passa oltre la fine di una lista', ['translations', 5, 'name']],
    ['nomina un campo che il form non ha', ['translations', 0, 'summary']],
    ['attraversa una riga letta da nessun elemento', ['rows', 0, 'name']],
  ])('tiene per il form il messaggio di un percorso che %s', async (_, path) => {
    failWith([{ path, message: 'Testo.', code: 'custom' }])

    await vi.waitFor(() => expect(feedback()).toBe('Testo.'))
    expect(document.querySelectorAll('[data-admin-field-error]')).toHaveLength(0)
  })
})
