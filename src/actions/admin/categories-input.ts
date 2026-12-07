import { z } from 'astro/zod'

import {
  code,
  distinctLocales,
  filled,
  hasSlug,
  locale,
  nonNegativeInteger,
  oneTextPerLocale,
  slugify,
  slugRule,
} from '@/actions/admin/fields'

const translation = z
  .object({ locale, name: filled, description: z.string().trim().nullish(), slug: z.string().trim().optional() })
  .transform(({ description, slug, ...rest }) => ({
    ...rest,
    description: description || null,
    slug: slugify(slug || rest.name),
  }))
  .refine(hasSlug, slugRule)

export const newCategorySchema = z.object({ code, position: nonNegativeInteger })

export const categorySchema = z.object({
  id: z.uuid(),
  translations: z.array(translation).min(1).refine(distinctLocales, oneTextPerLocale),
})

export const productCategoriesSchema = z
  .object({ productId: z.uuid(), categoryIds: z.array(z.uuid()) })
  .transform(({ productId, categoryIds }) => ({ productId, categoryIds: [...new Set(categoryIds)] }))

export type NewCategoryPayload = z.infer<typeof newCategorySchema>
export type CategoryPayload = z.infer<typeof categorySchema>
export type ProductCategoriesPayload = z.infer<typeof productCategoriesSchema>
