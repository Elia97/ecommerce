import { renderToFragment } from '@test/container'
import { describe, expect, it } from 'vitest'

import { TRACKING_CODE_PLACEHOLDER, TRACKING_URL_PATTERN } from '@/lib/shipping/tracking'

import { it as dictionary } from '@/i18n/admin/it'

import CarrierForm from './carrier-form.astro'

const SDA = { id: 'c1', code: 'sda', name: 'SDA', trackingUrl: null }

describe('i form dei corrieri', () => {
  it('chiede il codice soltanto al corriere nuovo, che dopo non lo cambia più', async () => {
    const added = await renderToFragment(CarrierForm, { props: {} })
    const saved = await renderToFragment(CarrierForm, { props: { carrier: SDA } })
    const code = added.querySelector('[data-carrier-add-form] [data-carrier-field="code"]')

    expect(code?.hasAttribute('required')).toBe(true)
    expect(added.getElementById(code?.getAttribute('aria-describedby') ?? '')?.textContent?.trim()).toBe(
      dictionary['admin.carriers.codeRule'],
    )
    expect(saved.querySelector('[data-carrier-save-form]')?.getAttribute('data-carrier-id')).toBe(SDA.id)
    expect(saved.querySelector('[data-carrier-field="code"]')).toBeNull()
    expect(saved.querySelector('[data-carrier-field="name"]')?.getAttribute('value')).toBe('SDA')
  })

  it('dà a ogni form il nome della sua scheda', async () => {
    const added = await renderToFragment(CarrierForm, { props: {} })
    const saved = await renderToFragment(CarrierForm, { props: { carrier: SDA } })
    const name = (document: typeof added) =>
      document
        .getElementById(document.querySelector('form')?.getAttribute('aria-labelledby') ?? '')
        ?.textContent?.trim()

    expect(name(added)).toBe(dictionary['admin.carriers.new'])
    expect(name(saved)).toBe('sda')
  })

  it("spiega l'indirizzo con il segnaposto che il link sostituisce, e lo lascia facoltativo", async () => {
    const document = await renderToFragment(CarrierForm, { props: { carrier: SDA } })
    const field = document.querySelector('[data-carrier-field="trackingUrl"]')
    const hint = document.getElementById(field?.getAttribute('aria-describedby') ?? '')

    expect(field?.getAttribute('pattern')).toBe(TRACKING_URL_PATTERN)
    expect(field?.hasAttribute('required')).toBe(false)
    expect(field?.getAttribute('title')).toContain(TRACKING_CODE_PLACEHOLDER)
    expect(hint?.textContent).toContain(TRACKING_CODE_PLACEHOLDER)
    expect(hint?.textContent).not.toContain('{placeholder}')
  })

  it.each([
    [{}, 'admin.carriers.create'],
    [{ carrier: SDA }, 'admin.carriers.save'],
  ] as const)('dà allo spazio dell’esito il messaggio del dizionario (%o)', async (props, submit) => {
    const document = await renderToFragment(CarrierForm, { props })

    expect(document.querySelector('[data-form-feedback]')?.getAttribute('data-i18n-failed')).toBe(
      dictionary['admin.form.saveFailed'],
    )
    expect(document.querySelector('button[type="submit"]')?.textContent?.trim()).toBe(dictionary[submit])
  })
})
