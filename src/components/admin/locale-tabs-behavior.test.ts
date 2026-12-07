// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'

import { activateLocale, createLocaleTabsBinding, localeTabId } from '@/components/admin/locale-tabs-behavior'

const LOCALES = ['it', 'en', 'de']

const tabs = `<div role="tablist" data-locale-tabs data-i18n-complete="completa" data-i18n-missing="mancante">
  ${LOCALES.map(
    (locale, index) => `<button type="button" role="tab" id="f-tab-${locale}" data-locale-tab="${locale}"
      aria-selected="${index === 0}" tabindex="${index === 0 ? 0 : -1}">${locale}<span data-locale-status></span></button>`,
  ).join('')}
</div>`

const block = (locale: string, fields: string) =>
  `<fieldset data-locale-block data-locale="${locale}" ${locale === 'it' ? '' : 'hidden'}>${fields}</fieldset>`

const name = (value: string, extra = '') =>
  `<input data-locale-field="name" data-locale-required value="${value}" ${extra} />`

function render(body: string): HTMLFormElement {
  document.body.innerHTML = `<form>${tabs}${body}<p id="outside">fuori</p><button type="submit">Salva</button></form>`
  createLocaleTabsBinding()()
  return document.querySelector('form') as HTMLFormElement
}

const tab = (locale: string) => document.querySelector(`[data-locale-tab="${locale}"]`) as HTMLButtonElement
const statusOf = (locale: string) => tab(locale).querySelector('[data-locale-status]')?.textContent
const visible = (form: HTMLFormElement) =>
  [...form.querySelectorAll<HTMLElement>('[data-locale-block]')]
    .filter((one) => !one.hidden)
    .map((one) => one.dataset.locale)
const press = (target: Element, key: string) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))

afterEach(() => {
  document.dispatchEvent(new Event('astro:before-swap'))
  document.body.innerHTML = ''
})

describe('le schede delle lingue', () => {
  it('compone l’id della scheda dal prefisso del form', () => {
    expect(localeTabId('product', 'en')).toBe('product-tab-en')
  })

  it('lega ogni pannello alla sua scheda, e salta quello di una lingua senza scheda', () => {
    const form = render(`${block('it', '')}${block('en', '')}${block('fr', '')}`)
    const [it, en, fr] = [...form.querySelectorAll('[data-locale-block]')]

    expect([it?.getAttribute('role'), it?.getAttribute('aria-labelledby')]).toEqual(['tabpanel', 'f-tab-it'])
    expect(en?.getAttribute('aria-labelledby')).toBe('f-tab-en')
    expect(fr?.hasAttribute('role')).toBe(false)
  })

  it('mostra il pannello della scheda cliccata, e ignora un clic fuori dalle schede', () => {
    const form = render(`${block('it', '')}${block('en', '')}`)

    tab('en').click()
    expect([visible(form), tab('en').getAttribute('aria-selected'), tab('en').tabIndex]).toEqual([['en'], 'true', 0])
    ;(document.getElementById('outside') as HTMLElement).click()
    expect(visible(form)).toEqual(['en'])
  })

  it('ignora una lingua che non ha una scheda', () => {
    const form = render(`${block('it', '')}${block('en', '')}`)

    activateLocale(form, 'fr')

    expect(visible(form)).toEqual(['it'])
  })
})

describe('la tastiera sulle schede', () => {
  it.each([
    ['ArrowRight', 'it', 'en'],
    ['ArrowRight', 'de', 'it'],
    ['ArrowLeft', 'it', 'de'],
    ['Home', 'de', 'it'],
    ['End', 'it', 'de'],
  ])('%s da %s porta il fuoco su %s', (key, from, to) => {
    const form = render(LOCALES.map((locale) => block(locale, '')).join(''))
    activateLocale(form, from)

    press(tab(from), key)

    expect([document.activeElement, visible(form)]).toEqual([tab(to), [to]])
  })

  it('lascia passare un altro tasto, e un tasto fuori dalle schede', () => {
    const form = render(block('it', name('')))

    expect(press(tab('it'), 'Enter')).toBe(true)
    expect(press(form.querySelector('input') as HTMLInputElement, 'ArrowRight')).toBe(true)
  })
})

describe('lo stato delle lingue', () => {
  it('segna mancante la lingua con un campo obbligatorio vuoto, e lo aggiorna mentre si scrive', () => {
    const form = render(`${block('it', name('Zaino'))}${block('en', name(''))}${block('de', name('', 'disabled'))}`)

    expect(LOCALES.map(statusOf)).toEqual(['completa', 'mancante', 'completa'])
    const field = form.querySelector('[data-locale="en"] input') as HTMLInputElement
    field.value = 'Backpack'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    expect(statusOf('en')).toBe('completa')
  })

  it('non conta un campo obbligatorio fuori dai pannelli', () => {
    render(`${block('it', '')}${name('')}`)

    expect(statusOf('it')).toBe('completa')
  })
})

describe('un campo non valido in un pannello nascosto', () => {
  it('porta il form sul pannello del primo campo non valido', () => {
    const form = render(`${block('it', name('Zaino'))}${block('en', name('', 'required'))}`)

    expect(form.checkValidity()).toBe(false)

    expect(visible(form)).toEqual(['en'])
  })

  it('resta dove è per un campo non valido che non è il primo, o che sta nel pannello visibile', () => {
    const form = render(`${block('it', name('', 'required'))}${block('en', name('', 'required'))}`)

    form.checkValidity()

    expect(visible(form)).toEqual(['it'])
  })
})
