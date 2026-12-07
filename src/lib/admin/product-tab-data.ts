import type { ProductTab } from '@/lib/admin/product-tabs'
import { listCategoryChoices, listCategoryLinks } from '@/lib/db/category-links'
import type { Db } from '@/lib/db/client'
import { listMeasurementSizes, listMeasurements } from '@/lib/db/measurements'
import { listPriceLists } from '@/lib/db/price-lists'
import { readAxes, readGrid } from '@/lib/db/variants'
import { DEFAULT_LOCALE } from '@/lib/site'

async function readPrices(db: Db, productId: string, priceListCode: string | null) {
  const priceLists = await listPriceLists(db)
  const priceList = priceLists.find((list) => list.code === priceListCode) ?? priceLists.find((list) => list.isDefault)
  const grid = priceList ? await readGrid(db, productId, priceList.id) : undefined
  return { priceLists, priceList, grid }
}

export async function readProductTab(db: Db, productId: string, tab: ProductTab, priceListCode: string | null) {
  switch (tab) {
    case 'data':
      return { tab }
    case 'categories': {
      const [choices, linked] = await Promise.all([
        listCategoryChoices(db, DEFAULT_LOCALE),
        listCategoryLinks(db, productId, DEFAULT_LOCALE),
      ])
      return { tab, choices, linked }
    }
    case 'axes':
      return { tab, ...(await readAxes(db, productId)) }
    case 'measurements': {
      const [sizes, measurements] = await Promise.all([
        listMeasurementSizes(db, productId),
        listMeasurements(db, productId),
      ])
      return { tab, sizes, measurements }
    }
    case 'prices':
      return { tab, ...(await readPrices(db, productId, priceListCode)) }
  }
}
