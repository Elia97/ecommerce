// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createGridBinding } from '@/components/admin/grid-behavior'

const cell = (variant: string, row: string, col: string, price: string, sku: string) =>
  `<td data-variant-id="${variant}" data-row="${row}" data-col="${col}">
    <input data-field="price" value="${price}" /><input data-field="sku" value="${sku}" /></td>`

function render({ legend = true, priceList = 'l1' } = {}): HTMLElement {
  document.body.innerHTML = `<div data-product-grid data-price-list-id="${priceList}"
      data-i18n-saved="Salvato" data-i18n-failed="Non salvato" data-i18n-illegible-one="Uno illeggibile"
      data-i18n-illegible-many="{count} illeggibili" data-i18n-modified-one="Una modificata"
      data-i18n-modified-many="{count} modificate">
    ${legend ? '<p id="legend" data-legend-modified></p>' : ''}
    <table>
      <tr><th><input data-fill-scope="col" data-fill-key="c1" data-fill-field="price" /></th></tr>
      <tr><th><input data-fill-scope="row" data-fill-key="s1" data-fill-field="price" /></th>
        ${cell('v1', 's1', 'c1', '10.00', 'A')}${cell('v2', 's1', 'c2', '', 'B')}</tr>
      <tr>${cell('v3', 's2', 'c1', '5.00', 'C')}<td><input data-other /></td></tr>
    </table>
    <p data-grid-feedback></p><button type="button" data-grid-save disabled>Salva</button><p data-grid-count></p>
  </div>`
  return document.querySelector('[data-product-grid]') as HTMLElement
}

const field = (variant: string, name: string) =>
  document.querySelector(`[data-variant-id="${variant}"] [data-field="${name}"]`) as HTMLInputElement
const type = (input: HTMLInputElement, value: string) => {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
}
const text = (selector: string) => document.querySelector(selector)?.textContent
const save = () => document.querySelector('[data-grid-save]') as HTMLButtonElement

afterEach(() => {
  document.dispatchEvent(new Event('astro:before-swap'))
  document.body.innerHTML = ''
})

describe('le modifiche nella griglia', () => {
  it('parte con il salvataggio spento, e lo accende alla prima modifica marcando la cella', () => {
    render()
    createGridBinding(vi.fn())()
    expect([save().disabled, text('[data-grid-count]')]).toEqual([true, ''])

    type(field('v1', 'price'), '12')

    expect([save().disabled, text('[data-grid-count]')]).toEqual([false, 'Una modificata'])
    expect(field('v1', 'price').closest('td')?.hasAttribute('data-modified')).toBe(true)
    expect([
      field('v1', 'price').getAttribute('aria-describedby'),
      field('v1', 'sku').hasAttribute('aria-describedby'),
    ]).toEqual(['legend', false])
  })

  it('riempie da un’intestazione tutta la riga o la colonna, e lascia stare un’intestazione vuota', () => {
    render({ legend: false })
    createGridBinding(vi.fn())()
    const [colFill, rowFill] = document.querySelectorAll<HTMLInputElement>('[data-fill-scope]')

    type(rowFill as HTMLInputElement, '20')
    type(colFill as HTMLInputElement, '')
    expect(['v1', 'v2', 'v3'].map((variant) => field(variant, 'price').value)).toEqual(['20', '20', '5.00'])
    type(colFill as HTMLInputElement, '30')

    expect(['v1', 'v2', 'v3'].map((variant) => field(variant, 'price').value)).toEqual(['30', '20', '30'])
    expect([text('[data-grid-count]'), field('v1', 'price').hasAttribute('aria-describedby')]).toEqual([
      '3 modificate',
      false,
    ])
  })

  it('chiede conferma prima di lasciare la pagina solo con modifiche non salvate', () => {
    render()
    createGridBinding(vi.fn())()
    const leave = () => {
      const event = new Event('beforeunload', { cancelable: true })
      window.dispatchEvent(event)
      return event.defaultPrevented
    }

    expect(leave()).toBe(false)
    type(field('v1', 'sku'), 'X')
    expect(leave()).toBe(true)
  })
})

describe('il salvataggio della griglia', () => {
  it('manda solo le celle cambiate, e dopo le considera salvate', async () => {
    render()
    const submit = vi.fn().mockResolvedValue({})
    createGridBinding(submit)()
    type(field('v1', 'price'), '12,5')
    type(field('v2', 'sku'), ' B2 ')
    type(field('v3', 'price'), '')

    save().click()

    await vi.waitFor(() => expect(text('[data-grid-feedback]')).toBe('Salvato'))
    expect(submit).toHaveBeenCalledWith({
      priceListId: 'l1',
      edits: [
        { variantId: 'v1', amountCents: 1250 },
        { variantId: 'v2', sku: 'B2' },
        { variantId: 'v3', amountCents: null },
      ],
    })
    expect([save().disabled, text('[data-grid-count]')]).toEqual([true, ''])
  })

  it.each([
    [['abc'], 'Uno illeggibile'],
    [['abc', 'x'], '2 illeggibili'],
  ])('salva il resto e conta i prezzi illeggibili %j', async (bad, message) => {
    render()
    const submit = vi.fn().mockResolvedValue({})
    createGridBinding(submit)()
    type(field('v1', 'sku'), 'Z')
    bad.forEach((value, index) => {
      type(field(index === 0 ? 'v1' : 'v3', 'price'), value)
    })

    save().click()

    await vi.waitFor(() => expect(text('[data-grid-feedback]')).toBe(message))
    expect(submit).toHaveBeenCalledWith({ priceListId: 'l1', edits: [{ variantId: 'v1', sku: 'Z' }] })
    expect(document.querySelector('[data-grid-feedback]')?.classList.contains('text-destructive')).toBe(true)
  })
})

describe('una griglia che non si salva o non si lega', () => {
  it.each([
    ['un errore della risposta', () => Promise.resolve({ error: new Error('conflitto') })],
    ['un rifiuto', () => Promise.reject(new Error('rete'))],
  ])('scrive il fallimento dopo %s, e tiene le modifiche', async (_, answer) => {
    render()
    createGridBinding(vi.fn(answer))()
    type(field('v1', 'price'), '12')

    save().click()

    await vi.waitFor(() => expect(text('[data-grid-feedback]')).toBe('Non salvato'))
    expect([save().disabled, text('[data-grid-count]')]).toEqual([false, 'Una modificata'])
  })

  it.each(['CONFLICT', 'NOT_FOUND'])('scrive il messaggio di un %s così come arriva', async (code) => {
    render()
    const refusal = Object.assign(new Error('SKU già usato.'), { code })
    createGridBinding(vi.fn(() => Promise.resolve({ error: refusal })))()
    type(field('v1', 'price'), '12')

    save().click()

    await vi.waitFor(() => expect(text('[data-grid-feedback]')).toBe('SKU già usato.'))
  })

  it('non lega una griglia senza listino, e non lega due volte la stessa', () => {
    render({ priceList: '' })
    const submit = vi.fn()
    createGridBinding(submit)()
    type(field('v1', 'price'), '12')
    expect(save().disabled).toBe(true)

    render()
    const binding = createGridBinding(submit)
    binding()
    document.dispatchEvent(new Event('astro:page-load'))
    type(field('v1', 'price'), '12')
    save().click()

    expect(submit).toHaveBeenCalledTimes(1)
  })
})
