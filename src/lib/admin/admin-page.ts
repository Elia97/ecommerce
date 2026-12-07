import type { AstroGlobal } from 'astro'

import { requireRole } from '@/lib/auth/guard'

import { admin } from '@/i18n/admin'
import { useTranslations } from '@/i18n/translate'

export async function openAdminPage({ request, currentLocale }: Pick<AstroGlobal, 'request' | 'currentLocale'>) {
  const guard = await requireRole(request, ['staff'])
  if (!guard.ok) return guard
  return { ok: true as const, user: guard.user, t: useTranslations(currentLocale, admin) }
}
