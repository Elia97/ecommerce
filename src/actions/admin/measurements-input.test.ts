import { describe, expect, it } from 'vitest'

import { it as dictionary } from '@/i18n/admin/it'

import { measurementsSchema } from '@/actions/admin/measurements-input'

const PRODUCT = '00000000-0000-4000-8000-0000000000aa'
const SMALL = '00000000-0000-4000-8000-0000000000bb'

function withItems(items: unknown[]) {
  return { productId: PRODUCT, items }
}

describe('measurementsSchema', () => {
  it('accetta le misure di una taglia e quelle del prodotto intero, che non ne ha', () => {
    const items = [
      { sizeId: SMALL, kind: 'waist', valueMm: 1100 },
      { sizeId: null, kind: 'width', valueMm: 250 },
    ]

    expect(measurementsSchema.parse(withItems(items))).toEqual(withItems(items))
  })

  it('accetta un salvataggio senza misure, che le toglie tutte', () => {
    expect(measurementsSchema.parse(withItems([]))).toEqual(withItems([]))
  })

  it('rifiuta un tipo che il check del database non conosce', () => {
    expect(() => measurementsSchema.parse(withItems([{ sizeId: null, kind: 'chest', valueMm: 900 }]))).toThrow()
  })

  it('rifiuta un valore che non è un numero intero e positivo di millimetri, compreso il null in cui il JSON trasforma NaN', () => {
    for (const valueMm of [0, -5, 12.5, null, 3_000_000_000]) {
      expect(() => measurementsSchema.parse(withItems([{ sizeId: null, kind: 'depth', valueMm }]))).toThrow()
    }
  })

  it('rifiuta la stessa misura due volte, anche senza taglia, perché la chiave unica la respingerebbe', () => {
    for (const sizeId of [SMALL, null]) {
      const twice = [
        { sizeId, kind: 'waist', valueMm: 1100 },
        { sizeId, kind: 'waist', valueMm: 1150 },
      ]

      expect(measurementsSchema.safeParse(withItems(twice)).error?.issues[0]?.message).toBe(
        dictionary['admin.validation.oneMeasurementPerCell'],
      )
    }
  })
})
