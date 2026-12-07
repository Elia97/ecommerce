import type { z } from 'astro/zod'

import { defineSafeAction } from '@/lib/forms/action-boundary'
import { DEFAULT_LOCALE } from '@/lib/site'

export interface AdminContext {
  request: Request
}

type AdminHandler<TInput extends z.ZodType<object>, TOutput> = (
  input: z.infer<TInput>,
  context: AdminContext,
) => Promise<TOutput>

export function defineAdminAction<TInput extends z.ZodType<object>, TOutput>(
  scope: string,
  { input, handler }: { input: TInput; handler: AdminHandler<TInput, TOutput> },
) {
  return defineSafeAction(`admin/${scope}`, {
    input: input.transform((payload) => ({ ...payload, locale: DEFAULT_LOCALE })),
    handler,
  })
}
