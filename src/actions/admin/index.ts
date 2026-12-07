import { addCarrier, saveCarrier } from '@/actions/admin/carriers'
import { saveProduct, saveProductGrid, syncProductGrid } from '@/actions/admin/catalog'
import { createCategoryAction, saveCategory, saveProductCategories } from '@/actions/admin/categories'
import { saveProductMeasurements } from '@/actions/admin/measurements'
import { correctOrderShipment, markOrderDelivered, markOrderShipped } from '@/actions/admin/orders'
import { deletePriceList, makeDefaultPriceList, savePriceList } from '@/actions/admin/price-lists'

export const admin = {
  saveProduct,
  syncProductGrid,
  saveProductGrid,
  createCategory: createCategoryAction,
  saveCategory,
  saveProductCategories,
  saveProductMeasurements,
  savePriceList,
  makeDefaultPriceList,
  deletePriceList,
  markOrderShipped,
  correctOrderShipment,
  markOrderDelivered,
  addCarrier,
  saveCarrier,
}
