import { describe, expect, it } from 'vitest'

import {
  currencyLocked,
  deletionBlocker,
  lacksDefault,
  type PriceListEntry,
  plural,
  withUsage,
} from '@/components/admin/price-list-display'

const entry = (over: Partial<PriceListEntry> = {}): PriceListEntry => ({
  id: 'l1',
  code: 'base',
  currency: 'EUR',
  isDefault: false,
  prices: 0,
  assignments: 0,
  ...over,
})

describe('i listini con il loro uso', () => {
  it('unisce a ogni listino i suoi conteggi, e zero a uno che non ne ha', () => {
    const lists = [entry(), entry({ id: 'l2' })].map(({ prices: _p, assignments: _a, ...list }) => list)

    expect(
      withUsage(lists, [{ id: 'l2', prices: 3, assignments: 1 }]).map(({ prices, assignments }) => [
        prices,
        assignments,
      ]),
    ).toEqual([
      [0, 0],
      [3, 1],
    ])
  })

  it('accorda il testo al numero', () => {
    expect([
      plural(1, 'admin.priceLists.pricesOne', 'admin.priceLists.pricesMany'),
      plural(4, 'admin.priceLists.pricesOne', 'admin.priceLists.pricesMany'),
    ]).toEqual([expect.not.stringContaining('{count}'), expect.stringContaining('4')])
  })

  it('blocca la valuta solo di un listino che ha prezzi', () => {
    expect([currencyLocked(undefined), currencyLocked(entry()), currencyLocked(entry({ prices: 2 }))]).toEqual([
      false,
      false,
      true,
    ])
  })
})

describe('che cosa impedisce di cancellare un listino', () => {
  it('nomina i prezzi, poi i clienti, poi il listino predefinito quando non è l’unico', () => {
    expect(deletionBlocker(entry({ prices: 2, assignments: 1 }), 2)).toContain('2')
    expect(deletionBlocker(entry({ assignments: 1 }), 2)).toContain('1')
    expect(deletionBlocker(entry({ isDefault: true }), 2)).toEqual(expect.any(String))
  })

  it('lascia cancellare un listino senza uso, e il predefinito quando è l’unico', () => {
    expect([deletionBlocker(entry(), 2), deletionBlocker(entry({ isDefault: true }), 1)]).toEqual([null, null])
  })

  it('avvisa quando ci sono listini ma nessuno è predefinito', () => {
    expect([lacksDefault([]), lacksDefault([entry()]), lacksDefault([entry({ isDefault: true })])]).toEqual([
      false,
      true,
      false,
    ])
  })
})
