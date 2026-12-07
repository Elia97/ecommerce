import { z } from 'astro/zod'

import { CODE_PATTERN } from '@/lib/db/codes'
import { POSTGRES_INTEGER_MAX } from '@/lib/db/postgres-integer'
import type { Locale } from '@/lib/db/schema/columns'
import { DEFAULT_LOCALE, SITE } from '@/lib/site'

import { admin } from '@/i18n/admin'
import { useTranslations } from '@/i18n/translate'

export const t = useTranslations(undefined, admin)

const LOCALES = Object.keys(SITE.localeTags) as [Locale, ...Locale[]]

export const locale = z.enum(LOCALES)

export const filled = z.string().trim().min(1, t('admin.validation.filled'))

export const nonNegativeInteger = z.number().int().min(0).max(POSTGRES_INTEGER_MAX)

export const code = z
  .string()
  .trim()
  .regex(new RegExp(`^(?:${CODE_PATTERN})$`), t('admin.validation.code'))

export function missingLocales(rows: readonly { locale: string }[]): Locale[] {
  const present = new Set(rows.map((row) => row.locale))
  return LOCALES.filter((code) => !present.has(code))
}

export function distinctLocales(rows: readonly { locale: string }[]): boolean {
  return new Set(rows.map((row) => row.locale)).size === rows.length
}

const LANGUAGES = new Intl.DisplayNames([DEFAULT_LOCALE], { type: 'language' })

const LIST = new Intl.ListFormat(DEFAULT_LOCALE, { type: 'conjunction' })

export function publishedLocalesMessage(missing: readonly string[]): string {
  const languages = LIST.format(missing.map((code) => LANGUAGES.of(code) as string))
  return t('admin.validation.publishedLocales').replace('{languages}', () => languages)
}

const DIACRITICS = /[\u0300-\u036f]/g

export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(DIACRITICS, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function hasSlug(entry: { slug: string }): boolean {
  return entry.slug !== ''
}

export const slugRule = { error: t('admin.validation.emptySlug'), path: ['slug'] }

export const oneTextPerLocale = t('admin.validation.oneTextPerLocale')
