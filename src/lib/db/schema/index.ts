import { authSchema } from './auth'
import { catalogSchema } from './catalog'
import { measurementSchema } from './measurement'
import { ordersSchema } from './orders'
import { pricingSchema } from './pricing'
import { shippingSchema } from './shipping'
import { taxonomySchema } from './taxonomy'

export const schema = {
  ...authSchema,
  ...catalogSchema,
  ...measurementSchema,
  ...ordersSchema,
  ...pricingSchema,
  ...shippingSchema,
  ...taxonomySchema,
}
