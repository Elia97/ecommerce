import { describe, expect, it } from 'vitest'

import { deliverySchema, shipmentSchema } from '@/actions/admin/orders-input'

const ORDER = '00000000-0000-4000-8000-0000000000aa'
const CARRIER = '00000000-0000-4000-8000-0000000000bb'

describe('shipmentSchema', () => {
  it('tiene il codice di spedizione come è stato incollato, senza gli spazi ai bordi', () => {
    expect(shipmentSchema.parse({ orderId: ORDER, carrierId: CARRIER, trackingCode: '  SDA123  ' })).toEqual({
      orderId: ORDER,
      carrierId: CARRIER,
      trackingCode: 'SDA123',
    })
  })

  it.each([
    ['un codice di spedizione vuoto', { orderId: ORDER, carrierId: CARRIER, trackingCode: '   ' }],
    ['un corriere nominato per codice invece che per id', { orderId: ORDER, carrierId: 'sda', trackingCode: 'X1' }],
    ['un ordine nominato per numero invece che per id', { orderId: '12', carrierId: CARRIER, trackingCode: 'X1' }],
  ])('rifiuta %s', (_name, input) => {
    expect(shipmentSchema.safeParse(input).success).toBe(false)
  })
})

describe('deliverySchema', () => {
  it("tiene l'ordine e lascia cadere il resto", () => {
    expect(deliverySchema.parse({ orderId: ORDER, trackingCode: 'SDA123' })).toEqual({ orderId: ORDER })
  })

  it('rifiuta un ordine che non è un uuid', () => {
    expect(deliverySchema.safeParse({ orderId: '12' }).success).toBe(false)
  })
})
