import { lastCall, postgresError, rowsHarness } from '@test/helpers/fake-rows'
import { describe, expect, it } from 'vitest'

import {
  type CategoryTranslationInput,
  createCategory,
  listCategories,
  saveCategoryTranslations,
} from '@/lib/db/categories'

const SHOES = '00000000-0000-4000-8000-0000000000aa'
const BAGS = '00000000-0000-4000-8000-0000000000bb'

const IT: CategoryTranslationInput = { locale: 'it', name: 'Scarpe', description: null, slug: 'scarpe' }

function answering(texts: Record<string, unknown>[]) {
  return (text: string) =>
    text.includes('from "category_translation"')
      ? texts
      : [
          { id: SHOES, code: 'scarpe' },
          { id: BAGS, code: 'borse' },
        ]
}

describe('listCategories', () => {
  it('reads the categories and their texts in one snapshot instead of two round trips', async () => {
    const { db, calls, client } = rowsHarness(answering([]))

    await listCategories(db)

    expect(client.transaction).toHaveBeenCalledOnce()
    expect(calls).toHaveLength(2)
    expect(calls[0]?.text).toContain('order by "category"."position", "category"."code"')
  })

  it('hands each category its own texts, and an empty list to the one that has none yet', async () => {
    const { db } = rowsHarness(answering([{ category_id: SHOES, ...IT }]))

    expect(await listCategories(db)).toEqual([
      { id: SHOES, code: 'scarpe', translations: [IT] },
      { id: BAGS, code: 'borse', translations: [] },
    ])
  })
})

describe('createCategory', () => {
  it('answers the id of the new category', async () => {
    const { db, calls } = rowsHarness(() => [{ id: SHOES }])

    expect(await createCategory(db, 'scarpe', 2)).toBe(SHOES)
    expect(lastCall(calls).params).toEqual(['scarpe', 2])
  })

  it('answers null when the code is taken, instead of throwing on the unique constraint', async () => {
    const { db, calls } = rowsHarness(() => [])

    expect(await createCategory(db, 'scarpe', 0)).toBeNull()
    expect(lastCall(calls).text).toContain('on conflict (code) do nothing')
  })
})

describe('saveCategoryTranslations', () => {
  it('writes every language in a single statement, so they go in together or not at all', async () => {
    const { db, calls, client } = rowsHarness(() => [{ category_id: SHOES }])

    await saveCategoryTranslations(db, SHOES, [IT])

    expect(calls).toHaveLength(1)
    expect(client.transaction).not.toHaveBeenCalled()
    expect(lastCall(calls).text).toContain(
      'from (values ($2::text, $3::text, $4::text, $5::text)) as incoming(locale, name, description, slug)',
    )
  })

  it('writes only when no other category holds one of the slugs in the same language', async () => {
    const { db, calls } = rowsHarness(() => [])

    await saveCategoryTranslations(db, SHOES, [IT])

    expect(lastCall(calls).text).toContain('where taken.category_id <> $6 and (taken.locale, taken.slug) in (($7, $8))')
    expect(lastCall(calls).params).toEqual([SHOES, 'it', 'Scarpe', null, 'scarpe', SHOES, 'it', 'scarpe'])
  })

  it('rewrites the texts a category already has instead of adding a second row per language', async () => {
    const { db, calls } = rowsHarness(() => [])

    await saveCategoryTranslations(db, SHOES, [IT])

    expect(lastCall(calls).text).toContain('on conflict (category_id, locale) do update')
  })

  it('answers applied when the written rows come back, slug-taken when the guard let none through', async () => {
    expect(await saveCategoryTranslations(rowsHarness(() => [{ category_id: SHOES }]).db, SHOES, [IT])).toBe('applied')
    expect(await saveCategoryTranslations(rowsHarness(() => []).db, SHOES, [IT])).toBe('slug-taken')
  })

  it.each([
    ['23505', 'category_translation_locale_slug_unique', 'slug-taken'],
    ['23503', 'category_translation_category_id_category_id_fk', 'not-found'],
  ])('answers %s on %s as %s', async (code, constraint, outcome) => {
    const { db } = rowsHarness(() => {
      throw postgresError(code, constraint)
    })

    expect(await saveCategoryTranslations(db, SHOES, [IT])).toBe(outcome)
  })

  it('sends nothing when there is no text to write, since a values list cannot be empty', async () => {
    const { db, calls } = rowsHarness(() => [])

    expect(await saveCategoryTranslations(db, SHOES, [])).toBe('applied')
    expect(calls).toHaveLength(0)
  })
})
