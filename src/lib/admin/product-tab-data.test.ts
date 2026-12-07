import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { PriceListRow } from '@/lib/admin/catalog-rows'
import { readProductTab } from '@/lib/admin/product-tab-data'
import { PRODUCT_TABS, type ProductTab } from '@/lib/admin/product-tabs'
import { listCategoryChoices, listCategoryLinks } from '@/lib/db/category-links'
import type { Db } from '@/lib/db/client'
import { listMeasurementSizes, listMeasurements } from '@/lib/db/measurements'
import { listPriceLists } from '@/lib/db/price-lists'
import { readAxes, readGrid } from '@/lib/db/variants'

vi.mock('@/lib/db/category-links')
vi.mock('@/lib/db/measurements')
vi.mock('@/lib/db/price-lists')
vi.mock('@/lib/db/variants')

const db = {} as Db
const PRODUCT = 'p1'
const RETAIL: PriceListRow = { id: 'list-retail', code: 'b2c', currency: 'EUR', isDefault: true }
const TRADE: PriceListRow = { id: 'list-trade', code: 'b2b', currency: 'EUR', isDefault: false }

const READERS = [
  listCategoryChoices,
  listCategoryLinks,
  readAxes,
  listMeasurementSizes,
  listMeasurements,
  listPriceLists,
  readGrid,
]

const OWN_READERS: Record<ProductTab, readonly unknown[]> = {
  data: [],
  categories: [listCategoryChoices, listCategoryLinks],
  axes: [readAxes],
  measurements: [listMeasurementSizes, listMeasurements],
  prices: [listPriceLists, readGrid],
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(listPriceLists).mockResolvedValue([RETAIL, TRADE])
})

describe('readProductTab, le letture', () => {
  it.each(PRODUCT_TABS)('la scheda %s chiama solo le sue', async (tab) => {
    await readProductTab(db, PRODUCT, tab, null)

    expect(READERS.filter((reader) => vi.mocked(reader).mock.calls.length > 0)).toEqual(OWN_READERS[tab])
  })

  it('le categorie le legge nella lingua di default', async () => {
    await readProductTab(db, PRODUCT, 'categories', null)

    expect(listCategoryChoices).toHaveBeenCalledWith(db, 'it')
    expect(listCategoryLinks).toHaveBeenCalledWith(db, PRODUCT, 'it')
  })
})

describe('readProductTab, la scheda dei prezzi', () => {
  it('legge la griglia del listino chiesto', async () => {
    expect(await readProductTab(db, PRODUCT, 'prices', 'b2b')).toMatchObject({ priceList: TRADE })
    expect(readGrid).toHaveBeenCalledWith(db, PRODUCT, 'list-trade')
  })

  it('apre il listino predefinito al posto di un codice che non esiste', async () => {
    await readProductTab(db, PRODUCT, 'prices', 'boh')

    expect(readGrid).toHaveBeenCalledWith(db, PRODUCT, 'list-retail')
  })

  it('senza listini non legge la griglia', async () => {
    vi.mocked(listPriceLists).mockResolvedValue([])

    expect(await readProductTab(db, PRODUCT, 'prices', null)).toEqual({
      tab: 'prices',
      priceLists: [],
      priceList: undefined,
      grid: undefined,
    })
    expect(readGrid).not.toHaveBeenCalled()
  })
})
