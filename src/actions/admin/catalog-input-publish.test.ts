import { describe, expect, it, vi } from 'vitest'

import { it as dictionary } from '@/i18n/admin/it'

import { productSchema } from '@/actions/admin/catalog-input'

vi.mock('@/lib/site', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/site')>()
  return { ...original, SITE: { ...original.SITE, localeTags: { it: 'it-IT', en: 'en-GB', de: 'de-DE' } } }
})

const EVERY_LOCALE = [
  { locale: 'it', name: 'Borsa a tracolla' },
  { locale: 'en', name: 'Shoulder bag' },
  { locale: 'de', name: 'Umhängetasche' },
]

function publish(translations: unknown[]) {
  return productSchema.safeParse({ code: 'borsa-01', position: 0, isPublished: true, translations })
}

const missing = (languages: string) => dictionary['admin.validation.publishedLocales'].replace('{languages}', languages)

describe('la pubblicazione in un sito con più lingue', () => {
  it('passa con il nome in tutte le lingue', () => {
    expect(publish(EVERY_LOCALE).success).toBe(true)
  })

  it('nomina tutte le lingue che mancano', () => {
    expect(publish(EVERY_LOCALE.slice(0, 1)).error?.issues.map((issue) => issue.message)).toEqual([
      missing('inglese e tedesco'),
    ])
  })

  it('nomina anche la lingua arrivata con il nome vuoto', () => {
    const translations = [EVERY_LOCALE[0], { locale: 'en', name: '', summary: 'Compact bag.' }]

    expect(publish(translations).error?.issues.find((issue) => issue.path[0] === 'isPublished')?.message).toBe(
      missing('inglese e tedesco'),
    )
  })

  it('non serve a una scheda non pubblicata, che si salva con la sola lingua di default', () => {
    const draft = { code: 'borsa-01', position: 0, isPublished: false, translations: EVERY_LOCALE.slice(0, 1) }
    expect(productSchema.safeParse(draft).success).toBe(true)
  })
})
