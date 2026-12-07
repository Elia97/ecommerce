import { describe, expect, it } from 'vitest'

import {
  buildGridModel,
  formatAmount,
  PRICE_MAX_LENGTH,
  parseAmountCents,
  parseAxisCodes,
} from '@/components/admin/grid-model'

import { POSTGRES_INTEGER_MAX } from '@/lib/db/postgres-integer'

const cell = (sizeId: string | null, colorId: string | null) => ({
  variantId: `v-${sizeId}-${colorId}`,
  sizeId,
  colorId,
  sku: '',
  amountCents: null,
})

describe('il modello della griglia', () => {
  it('trova la cella di ogni incrocio fra taglia e colore', () => {
    const model = buildGridModel({
      sizes: [{ id: 's', code: 'S' }],
      colors: [{ id: 'r', code: 'Rosso' }],
      cells: [cell('s', 'r')],
    })

    expect([model.rows, model.columns]).toEqual([[{ id: 's', code: 'S' }], [{ id: 'r', code: 'Rosso' }]])
    expect(model.cellAt('s', 'r')?.variantId).toBe('v-s-r')
    expect(model.cellAt('s', 'x')).toBeUndefined()
  })

  it('mette un segnaposto al posto di un asse vuoto, e lì trova la variante unica', () => {
    const model = buildGridModel({ sizes: [], colors: [], cells: [cell(null, null)] })

    expect(model.rows).toEqual([{ id: '', code: '—' }])
    expect(model.cellAt('', '')?.variantId).toBe('v-null-null')
  })
})

describe('gli importi', () => {
  it('scrive i centesimi con due decimali, e niente per un prezzo che manca', () => {
    expect([formatAmount(1990), formatAmount(0), formatAmount(null)]).toEqual(['19.90', '0.00', ''])
  })

  it('legge un importo con il punto o con la virgola, e vuoto come prezzo tolto', () => {
    expect([parseAmountCents('19,9'), parseAmountCents(' 7.05 '), parseAmountCents('  ')]).toEqual([1990, 705, null])
  })

  it('rifiuta un importo illeggibile, negativo o oltre il massimo della colonna', () => {
    expect([parseAmountCents('abc'), parseAmountCents('-1'), parseAmountCents('99999999')]).toEqual([
      undefined,
      undefined,
      undefined,
    ])
  })

  it('non legge come decimali il punto delle migliaia, né le notazioni che Number accetta', () => {
    expect(['1.500', '1e3', '0x10', '1,5,0'].map(parseAmountCents)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ])
  })

  it('lascia scrivere il massimo che la colonna regge, e non oltre', () => {
    const largest = '9'.repeat(PRICE_MAX_LENGTH - 3)

    expect(parseAmountCents(`${largest}.99`)).toBeLessThanOrEqual(POSTGRES_INTEGER_MAX)
  })
})

describe('i codici delle taglie e dei colori', () => {
  it('divide a virgole, punti e virgola e a capo, togliendo vuoti e ripetizioni', () => {
    expect(parseAxisCodes(' S, M;\nM,,L \n')).toEqual(['S', 'M', 'L'])
  })

  it('porta i codici in maiuscolo, così m e M sono la stessa taglia', () => {
    expect(parseAxisCodes('m, M, xl')).toEqual(['M', 'XL'])
  })
})
