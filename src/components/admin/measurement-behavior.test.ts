// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'

import { buildMeasurementsPayload, createMeasurementsFormBinding } from '@/components/admin/measurement-behavior'
import { CENTIMETRES_PATTERN, centimetresToMm, formatCentimetres } from '@/components/admin/measurement-model'

const cell = (size: string, kind: string, value: string) =>
  `<input data-measurement-size="${size}" data-measurement-kind="${kind}" value="${value}" />`

function render(): HTMLFormElement {
  document.body.innerHTML = `<form data-measurements-form data-product-id="p1">
    ${cell('', 'waist', '80')}${cell('s1', 'length', ' 72,5 ')}${cell('s1', 'width', '')}${cell('s1', 'weight', '3')}
    <button type="submit">Salva</button>
  </form>`
  return document.querySelector('form') as HTMLFormElement
}

afterEach(() => {
  vi.restoreAllMocks()
  document.dispatchEvent(new Event('astro:before-swap'))
  document.body.innerHTML = ''
})

describe('i centimetri delle misure', () => {
  it('mostra i centimetri interi senza decimali e gli altri con uno', () => {
    expect([formatCentimetres(800), formatCentimetres(725)]).toEqual(['80', '72.5'])
  })

  it('converte in millimetri con il punto o con la virgola', () => {
    expect([centimetresToMm('72,5'), centimetresToMm(' 80 ')]).toEqual([725, 800])
  })

  it.each([
    ['80', true],
    ['72,5', true],
    ['0.5', true],
    ['0', false],
    ['7.25', false],
    ['07', false],
    ['123456789', false],
  ])('il campo accetta «%s»: %s', (value, valid) => {
    expect(new RegExp(`^(?:${CENTIMETRES_PATTERN})$`).test(value)).toBe(valid)
  })
})

describe('il form delle misure', () => {
  it('manda le celle compilate, senza taglia quando la riga è generale, e salta un tipo sconosciuto', () => {
    expect(buildMeasurementsPayload(render())).toEqual({
      productId: 'p1',
      items: [
        { sizeId: null, kind: 'waist', valueMm: 800 },
        { sizeId: 's1', kind: 'length', valueMm: 725 },
      ],
    })
  })

  it('torna alla scheda delle misure', async () => {
    const assign = vi.spyOn(window.location, 'assign').mockImplementation(() => undefined)
    const form = render()
    createMeasurementsFormBinding(vi.fn().mockResolvedValue({ data: { ok: true } }))()

    form.requestSubmit()

    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/admin/prodotti/p1?scheda=measurements&salvato=1'))
  })
})
