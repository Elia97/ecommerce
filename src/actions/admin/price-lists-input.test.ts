import { describe, expect, it } from 'vitest'

import { it as dictionary } from '@/i18n/admin/it'

import { priceListRefSchema, priceListSchema } from '@/actions/admin/price-lists-input'

const LIST = '00000000-0000-4000-8000-0000000000aa'

describe('priceListSchema', () => {
  it('porta la valuta in maiuscolo prima di controllarla, e ripulisce i due campi', () => {
    expect(priceListSchema.parse({ code: ' b2c-it ', currency: ' eur ' })).toEqual({ code: 'b2c-it', currency: 'EUR' })
  })

  it.each(['QQQ', 'EU', 'EURO'])('rifiuta %s, che il runtime non conosce come valuta', (currency) => {
    expect(priceListSchema.safeParse({ code: 'b2c-it', currency }).error?.issues[0]?.message).toBe(
      dictionary['admin.validation.currency'],
    )
  })

  it.each(['B2C', 'b2c_it', 'b2c it'])('rifiuta il codice %j, che non si legge pulito in un URL', (code) => {
    expect(priceListSchema.safeParse({ code, currency: 'EUR' }).success).toBe(false)
  })

  it('accetta un listino senza id, che è come ne arriva uno nuovo', () => {
    expect(priceListSchema.parse({ code: 'usa', currency: 'USD' }).id).toBeUndefined()
  })

  it('rifiuta un id che non è un uuid', () => {
    expect(priceListSchema.safeParse({ id: '', code: 'usa', currency: 'USD' }).success).toBe(false)
  })
})

describe('priceListRefSchema', () => {
  it('nomina un listino con il suo uuid', () => {
    expect(priceListRefSchema.parse({ id: LIST })).toEqual({ id: LIST })
    expect(priceListRefSchema.safeParse({ id: 'b2c-it' }).success).toBe(false)
  })
})
