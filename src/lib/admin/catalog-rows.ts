import type { listCategories } from '@/lib/db/categories'
import type { listCategoryChoices } from '@/lib/db/category-links'
import type { listMeasurements } from '@/lib/db/measurements'
import type { listPriceLists, listPriceListUsage } from '@/lib/db/price-lists'
import type { getProduct } from '@/lib/db/products'
import type { readGrid } from '@/lib/db/variants'

type Row<Read extends (...args: never[]) => Promise<readonly unknown[]>> = Awaited<ReturnType<Read>>[number]

export type ProductDetail = NonNullable<Awaited<ReturnType<typeof getProduct>>>
export type CategoryEntry = Row<typeof listCategories>
export type CategoryChoice = Row<typeof listCategoryChoices>
export type MeasurementEntry = Row<typeof listMeasurements>
export type PriceListRow = Row<typeof listPriceLists>
export type PriceListUsage = Row<typeof listPriceListUsage>
export type Grid = Awaited<ReturnType<typeof readGrid>>
export type GridCell = Grid['cells'][number]
