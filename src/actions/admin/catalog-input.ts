import { z } from 'astro/zod'

import type { saveGrid } from '@/lib/db/grid-write'

import {
  code,
  distinctLocales,
  filled,
  hasSlug,
  locale,
  missingLocales,
  nonNegativeInteger,
  oneTextPerLocale,
  publishedLocalesMessage,
  slugify,
  slugRule,
} from '@/actions/admin/fields'

type CellEdit = Parameters<typeof saveGrid>[2][number]

const isNamed = (row: { name: string }): boolean => row.name.trim() !== ''

const translation = z
  .object({
    locale,
    name: filled,
    summary: z.string().trim().nullish(),
    description: z.string().trim().nullish(),
    slug: z.string().trim().optional(),
  })
  .transform(({ summary, description, slug, ...rest }) => ({
    ...rest,
    summary: summary || null,
    description: description || null,
    slug: slugify(slug || rest.name),
  }))
  .refine(hasSlug, slugRule)

export const productSchema = z
  .object({
    id: z.uuid().optional(),
    code,
    position: nonNegativeInteger,
    isPublished: z.boolean(),
    translations: z.array(translation).refine(distinctLocales, oneTextPerLocale),
  })
  .superRefine((input, context) => {
    const missing = input.isPublished ? missingLocales(input.translations.filter(isNamed)) : []
    if (missing.length === 0) return
    context.addIssue({ code: 'custom', message: publishedLocalesMessage(missing), path: ['isPublished'] })
  })

function normalizeCodes(codes: readonly string[]): string[] {
  return [...new Set(codes.map((axisCode) => axisCode.trim().toUpperCase()).filter((axisCode) => axisCode.length > 0))]
}

const axisCodes = z.array(z.string()).transform(normalizeCodes)

export const gridAxesSchema = z.object({
  productId: z.uuid(),
  productCode: filled,
  sizes: axisCodes,
  colors: axisCodes,
})

const cellFields = z.object({
  variantId: z.uuid(),
  sku: filled.optional(),
  amountCents: nonNegativeInteger.nullable().optional(),
})

function toCellEdit({ variantId, sku, amountCents }: z.infer<typeof cellFields>): CellEdit {
  return {
    variantId,
    ...(sku === undefined ? {} : { sku }),
    ...(amountCents === undefined ? {} : { amountCents }),
  }
}

export const gridSchema = z.object({
  priceListId: z.uuid(),
  edits: z.array(cellFields.transform(toCellEdit)),
})

export type ProductPayload = z.infer<typeof productSchema>
export type GridAxesPayload = z.infer<typeof gridAxesSchema>
export type GridPayload = z.infer<typeof gridSchema>
