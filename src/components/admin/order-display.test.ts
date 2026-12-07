import { describe, expect, it } from 'vitest'

import { addressLines, formatOrderAmount, formatOrderDate, ORDER_STATUS_LABELS } from '@/components/admin/order-display'

import { it as dictionary } from '@/i18n/admin/it'

const ADDRESS = {
  firstName: 'Ada',
  lastName: 'Lovelace',
  address: 'Via Roma 1',
  postalCode: '20100',
  city: 'Milano',
  province: 'MI',
  country: 'IT',
}

describe('formatOrderDate', () => {
  it("scrive un istante d'estate nell'ora italiana, due ore dopo UTC", () => {
    expect(formatOrderDate('2026-09-12T14:03:22.123Z')).toBe('12/09/2026, 16:03')
  })

  it("scrive un istante d'inverno nell'ora italiana, un'ora dopo UTC, anche oltre la mezzanotte", () => {
    expect(formatOrderDate('2026-01-15T23:30:00.000Z')).toBe('16/01/2026, 00:30')
  })
})

describe('formatOrderAmount', () => {
  it("scrive l'importo in centesimi nella valuta dell'ordine, all'italiana", () => {
    expect(formatOrderAmount(12_290, 'EUR').replace(/\s/g, ' ')).toBe('122,90 €')
    expect(formatOrderAmount(500, 'USD').replace(/\s/g, ' ')).toBe('5,00 USD')
  })
})

describe('addressLines', () => {
  it('mette nome, via, CAP con città e provincia e il nome del paese su righe separate', () => {
    expect(addressLines(ADDRESS)).toEqual(['Ada Lovelace', 'Via Roma 1', '20100 Milano MI', 'Italia'])
  })

  it('salta la provincia che manca e lascia il codice di un paese senza nome', () => {
    expect(addressLines({ ...ADDRESS, province: null, country: 'XX' }).slice(2)).toEqual(['20100 Milano', 'XX'])
  })
})

describe('ORDER_STATUS_LABELS', () => {
  it('dà a ogni stato il suo nome nel dizionario', () => {
    expect(ORDER_STATUS_LABELS).toEqual({
      preparing: dictionary['admin.orders.statusPreparing'],
      shipped: dictionary['admin.orders.statusShipped'],
      delivered: dictionary['admin.orders.statusDelivered'],
    })
  })
})
