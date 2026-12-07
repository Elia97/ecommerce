import { renderToFragment } from '@test/container'
import { describe, expect, it } from 'vitest'

import { it as dictionary } from '@/i18n/admin/it'

import MeasurementsForm from './measurements-form.astro'
import ProductGrid from './product-grid.astro'
import Table from './table.astro'

const GRID = {
  sizes: [{ id: 's', code: 'S' }],
  colors: [
    { id: 'r', code: 'Rosso' },
    { id: 'b', code: 'Blu' },
  ],
  cells: [{ variantId: 'v1', sizeId: 's', colorId: 'r', sku: 'OG-S-R', amountCents: 1990 }],
}

const renderGrid = (grid = GRID) =>
  renderToFragment(ProductGrid, { props: { grid, priceListId: 'l1', currency: 'EUR' } })

describe('la griglia dei prezzi', () => {
  it('dice nella didascalia quante taglie e quanti colori, e la valuta', async () => {
    const caption = (await renderGrid()).querySelector('caption')?.textContent

    expect(caption).toContain('EUR')
    expect(caption).not.toMatch(/\{\w+\}/)
  })

  it('usa la didascalia della variante unica quando non ci sono assi', async () => {
    const document = await renderGrid({ sizes: [], colors: [], cells: [] })

    expect(document.querySelector('caption')?.textContent).toBe(
      dictionary['admin.grid.captionSingle'].replace('{currency}', 'EUR'),
    )
  })

  it('dà a ogni campo di una cella il nome della sua combinazione', async () => {
    const cell = (await renderGrid()).querySelector('[data-variant-id="v1"]')
    const labels = [...(cell?.querySelectorAll('input') ?? [])].map((input) => input.getAttribute('aria-label'))

    expect(labels).toEqual([
      dictionary['admin.grid.price'].replace('{combination}', 'S / Rosso'),
      dictionary['admin.grid.sku'].replace('{combination}', 'S / Rosso'),
    ])
    expect(cell?.querySelector('[data-field="price"]')?.getAttribute('value')).toBe('19.90')
  })

  it('lascia una cella vuota dove la variante non esiste, e il salvataggio spento', async () => {
    const document = await renderGrid()

    expect(document.querySelector('td[data-col="b"]')?.hasAttribute('data-variant-id')).toBe(false)
    expect(document.querySelector('[data-grid-save]')?.hasAttribute('disabled')).toBe(true)
    expect(document.querySelector('[data-legend-modified]')?.id).toBe('grid-legend-modified')
    expect(document.querySelectorAll('[data-fill-scope]')).toHaveLength(3)
  })
})

describe('il form delle misure', () => {
  it('dà a ogni cella il nome della misura e della taglia, con la riga generale per prima', async () => {
    const document = await renderToFragment(MeasurementsForm, {
      props: {
        productId: 'p1',
        sizes: [{ id: 's', code: 'S' }],
        measurements: [{ sizeId: 's', kind: 'waist', valueMm: 805 }],
      },
    })
    const waist = document.querySelector('[data-measurement-size="s"][data-measurement-kind="waist"]')

    expect(waist?.getAttribute('value')).toBe('80.5')
    expect(waist?.getAttribute('aria-label')).toContain('S')
    expect(document.querySelector('[data-measurement-size=""]')?.getAttribute('aria-label')).toContain(
      dictionary['admin.measurements.noSize'],
    )
  })
})

describe('la tabella', () => {
  it('con un nome diventa una regione raggiungibile da tastiera, senza resta un contenitore', async () => {
    const named = (await renderToFragment(Table, { props: { label: 'Prodotti' } })).querySelector('div')
    const plain = (await renderToFragment(Table, { props: {} })).querySelector('div')

    expect([named?.getAttribute('role'), named?.getAttribute('tabindex'), named?.getAttribute('aria-label')]).toEqual([
      'region',
      '0',
      'Prodotti',
    ])
    expect([plain?.hasAttribute('role'), plain?.hasAttribute('tabindex')]).toEqual([false, false])
  })
})
