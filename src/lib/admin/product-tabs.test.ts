import { describe, expect, it } from 'vitest'

import { PRODUCT_TABS, productTab, productTabPath } from '@/lib/admin/product-tabs'

describe('productTab', () => {
  it.each(PRODUCT_TABS)('riconosce la scheda %s', (tab) => {
    expect(productTab(tab)).toBe(tab)
  })

  it.each([null, '', 'boh', 'media'])('apre DATI per il valore %j', (value) => {
    expect(productTab(value)).toBe('data')
  })
})

describe('productTabPath', () => {
  it('lascia DATI senza parametro, anche con la query del salvataggio', () => {
    expect(productTabPath('p1', 'data')).toBe('/admin/prodotti/p1')
    expect(productTabPath('p1', 'data', { salvato: '1' })).toBe('/admin/prodotti/p1?salvato=1')
  })

  it('porta le altre schede nel parametro scheda, con la query in coda', () => {
    expect(productTabPath('p1', 'prices')).toBe('/admin/prodotti/p1?scheda=prices')
    expect(productTabPath('p1', 'axes', { salvato: '1' })).toBe('/admin/prodotti/p1?scheda=axes&salvato=1')
  })
})
