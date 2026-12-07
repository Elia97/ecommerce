import { authSchema } from './auth'
import { catalogSchema } from './catalog'
import { measurementSchema } from './measurement'
import { pricingSchema } from './pricing'
import { taxonomySchema } from './taxonomy'

export const schema = {
  ...authSchema,
  ...catalogSchema,
  ...measurementSchema,
  ...pricingSchema,
  ...taxonomySchema,
}
