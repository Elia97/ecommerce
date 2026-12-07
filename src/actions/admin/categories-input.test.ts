import { describe, expect, it } from 'vitest'

import { it as dictionary } from '@/i18n/admin/it'

import { categorySchema, newCategorySchema, productCategoriesSchema } from '@/actions/admin/categories-input'

const CATEGORY = '00000000-0000-4000-8000-0000000000aa'
const BAGS = '00000000-0000-4000-8000-0000000000bb'
const EXTRAS = '00000000-0000-4000-8000-0000000000cc'

describe('newCategorySchema', () => {
  it('ripulisce il codice e tiene l’ordine', () => {
    expect(newCategorySchema.parse({ code: ' borse-uomo ', position: 10 })).toEqual({
      code: 'borse-uomo',
      position: 10,
    })
  })

  it('rifiuta un codice che non si legge pulito in un URL, con il messaggio del dizionario', () => {
    expect(newCategorySchema.safeParse({ code: 'Borse Uomo', position: 0 }).error?.issues[0]?.message).toBe(
      dictionary['admin.validation.code'],
    )
  })

  it('rifiuta un ordine negativo o con i decimali', () => {
    expect(newCategorySchema.safeParse({ code: 'borse', position: -1 }).success).toBe(false)
    expect(newCategorySchema.safeParse({ code: 'borse', position: 1.5 }).success).toBe(false)
  })
})

describe('categorySchema', () => {
  it('ricava lo slug dal nome quando nessuno lo ha scritto', () => {
    const parsed = categorySchema.parse({ id: CATEGORY, translations: [{ locale: 'it', name: 'Borse e zaini' }] })

    expect(parsed.translations).toEqual([
      { locale: 'it', name: 'Borse e zaini', description: null, slug: 'borse-e-zaini' },
    ])
  })

  it('tiene lo slug scritto a mano, nella forma di un URL', () => {
    const parsed = categorySchema.parse({
      id: CATEGORY,
      translations: [{ locale: 'it', name: 'Borse', slug: ' Borse & Zaini ' }],
    })

    expect(parsed.translations[0]?.slug).toBe('borse-zaini')
  })

  it('ripulisce il testo della categoria', () => {
    const parsed = categorySchema.parse({
      id: CATEGORY,
      translations: [{ locale: 'it', name: 'Custodie', description: '  Custodie imbottite.  ' }],
    })

    expect(parsed.translations[0]?.description).toBe('Custodie imbottite.')
  })

  it('rifiuta uno slug che resta vuoto, con il messaggio sul campo dello slug', () => {
    const parsed = categorySchema.safeParse({ id: CATEGORY, translations: [{ locale: 'it', name: '—' }] })

    expect(parsed.error?.issues.map((issue) => [issue.path, issue.message])).toEqual([
      [['translations', 0, 'slug'], dictionary['admin.validation.emptySlug']],
    ])
  })

  it('rifiuta la stessa lingua due volte, che l’upsert respingerebbe', () => {
    const translations = [
      { locale: 'it', name: 'Borse' },
      { locale: 'it', name: 'Zaini' },
    ]

    expect(categorySchema.safeParse({ id: CATEGORY, translations }).error?.issues[0]?.message).toBe(
      dictionary['admin.validation.oneTextPerLocale'],
    )
  })

  it('rifiuta un salvataggio senza testi', () => {
    expect(categorySchema.safeParse({ id: CATEGORY, translations: [] }).success).toBe(false)
  })

  it('rifiuta una lingua che il sito non serve', () => {
    expect(categorySchema.safeParse({ id: CATEGORY, translations: [{ locale: 'fr', name: 'Sacs' }] }).success).toBe(
      false,
    )
  })
})

describe('productCategoriesSchema', () => {
  it('tiene l’ordine del pannello, che è l’ordine dei collegamenti', () => {
    expect(productCategoriesSchema.parse({ productId: CATEGORY, categoryIds: [EXTRAS, BAGS] })).toEqual({
      productId: CATEGORY,
      categoryIds: [EXTRAS, BAGS],
    })
  })

  it('collega una categoria una volta sola anche se scelta due volte, che la chiave respingerebbe', () => {
    expect(
      productCategoriesSchema.parse({ productId: CATEGORY, categoryIds: [BAGS, EXTRAS, BAGS] }).categoryIds,
    ).toEqual([BAGS, EXTRAS])
  })

  it('accetta nessuna categoria, che è come un prodotto esce da tutte', () => {
    expect(productCategoriesSchema.parse({ productId: CATEGORY, categoryIds: [] }).categoryIds).toEqual([])
  })

  it('rifiuta quello che non è un id di categoria', () => {
    expect(productCategoriesSchema.safeParse({ productId: CATEGORY, categoryIds: ['borse'] }).success).toBe(false)
  })
})
