import { renderToFragment } from '@test/container'
import { describe, expect, it } from 'vitest'

import Select from './select.astro'

const options = [
  { value: 'call', label: 'Call' },
  { value: 'quote', label: 'Quote' },
]

async function render(value?: string, props: { required?: boolean; placeholder?: string | undefined } = {}) {
  const document = await renderToFragment(Select, { props: { options, placeholder: 'Choose', value, ...props } })
  const label = document.querySelector('[data-select-value]')
  return {
    native: document.querySelector('[data-select-native]'),
    trigger: document.querySelector('[data-select-trigger]'),
    selected: Array.from(document.querySelectorAll('[data-select-native] option[selected]'), (option) =>
      option.getAttribute('value'),
    ),
    placeholder: document.querySelector('[data-select-native] option[value=""]'),
    listed: Array.from(document.querySelectorAll('[role="option"]'), (option) => [
      option.getAttribute('data-value'),
      option.textContent?.trim(),
    ]),
    label: label?.textContent?.trim(),
    muted: label?.classList.contains('text-muted-foreground'),
  }
}

describe('select.astro', () => {
  it("segna il valore iniziale nel select nativo e nell'etichetta del trigger", async () => {
    const select = await render('quote')

    expect(select.selected).toEqual(['quote'])
    expect(select.native?.hasAttribute('value')).toBe(false)
    expect(select.label).toBe('Quote')
    expect(select.muted).toBe(false)
  })

  it('senza valore resta sul placeholder, attenuato', async () => {
    const select = await render()

    expect(select.selected).toEqual([''])
    expect(select.label).toBe('Choose')
    expect(select.muted).toBe(true)
  })

  it('con un valore che nessuna opzione porta resta sul placeholder', async () => {
    const select = await render('missing')

    expect(select.selected).toEqual([''])
    expect(select.label).toBe('Choose')
  })

  it('facoltativo, offre il placeholder come scelta vuota nel nativo e per prima nella listbox', async () => {
    const select = await render('quote')

    expect(select.placeholder?.hasAttribute('disabled')).toBe(false)
    expect(select.listed).toEqual([
      ['', 'Choose'],
      ['call', 'Call'],
      ['quote', 'Quote'],
    ])
  })

  it('obbligatorio, non lascia scegliere il placeholder', async () => {
    const select = await render(undefined, { required: true })

    expect(select.placeholder?.hasAttribute('disabled')).toBe(true)
    expect(select.listed.map(([value]) => value)).toEqual(['call', 'quote'])
  })

  it('facoltativo senza placeholder, elenca solo le sue opzioni', async () => {
    const select = await render(undefined, { placeholder: undefined })

    expect(select.placeholder).toBeNull()
    expect(select.listed.map(([value]) => value)).toEqual(['call', 'quote'])
  })

  it('rende il trigger come un combobox che apre una listbox', async () => {
    const select = await render()

    expect(select.trigger?.getAttribute('role')).toBe('combobox')
    expect(select.trigger?.getAttribute('aria-haspopup')).toBe('listbox')
  })
})
