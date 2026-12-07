import { z } from 'astro/zod'

import { code, t } from '@/actions/admin/fields'

const CURRENCIES = new Set(Intl.supportedValuesOf('currency'))

const currency = z
  .string()
  .trim()
  .toUpperCase()
  .refine((value) => CURRENCIES.has(value), t('admin.validation.currency'))

export const priceListSchema = z.object({
  id: z.uuid().optional(),
  code,
  currency,
})

export const priceListRefSchema = z.object({ id: z.uuid() })

export type PriceListPayload = z.infer<typeof priceListSchema>
export type PriceListRefPayload = z.infer<typeof priceListRefSchema>
