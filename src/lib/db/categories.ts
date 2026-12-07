import { sql } from 'drizzle-orm'

import type { Db } from '@/lib/db/client'
import { category } from '@/lib/db/schema/catalog'
import type { Locale } from '@/lib/db/schema/columns'
import { categoryTranslation } from '@/lib/db/schema/taxonomy'
import { CONSTRAINT, outcomeOf } from '@/lib/db/violations'

export type CategoryTranslationInput = { locale: Locale; name: string; description: string | null; slug: string }

type CategoryEntry = { id: string; code: string; translations: CategoryTranslationInput[] }

type TranslationRow = CategoryTranslationInput & { category_id: string }

export async function listCategories(db: Db): Promise<CategoryEntry[]> {
  const [heads, texts] = await db.batch([
    db.execute<{ id: string; code: string }>(sql`
      select ${category.id}, ${category.code}
      from ${category}
      order by ${category.position}, ${category.code}
    `),
    db.execute<TranslationRow>(sql`
      select ${categoryTranslation.categoryId}, ${categoryTranslation.locale},
        ${categoryTranslation.name}, ${categoryTranslation.description}, ${categoryTranslation.slug}
      from ${categoryTranslation}
      order by ${categoryTranslation.locale}
    `),
  ])
  return heads.rows.map(({ id, code }) => ({
    id,
    code,
    translations: texts.rows
      .filter((row) => row.category_id === id)
      .map(({ locale, name, description, slug }) => ({ locale, name, description, slug })),
  }))
}

export async function createCategory(db: Db, code: string, position: number): Promise<string | null> {
  const { rows } = await db.execute<{ id: string }>(sql`
    insert into ${category} (code, position)
    values (${code}, ${position})
    on conflict (code) do nothing
    returning ${category.id}
  `)
  return rows[0]?.id ?? null
}

function takenSlugs(categoryId: string, translations: readonly CategoryTranslationInput[]) {
  const pairs = sql.join(
    translations.map((row) => sql`(${row.locale}, ${row.slug})`),
    sql`, `,
  )
  return sql`
    select 1 from ${categoryTranslation} taken
    where taken.category_id <> ${categoryId} and (taken.locale, taken.slug) in (${pairs})
  `
}

export async function saveCategoryTranslations(
  db: Db,
  categoryId: string,
  translations: readonly CategoryTranslationInput[],
): Promise<'applied' | 'slug-taken' | 'not-found'> {
  if (translations.length === 0) return 'applied'
  const incoming = sql.join(
    translations.map(
      (row) => sql`(${row.locale}::text, ${row.name}::text, ${row.description}::text, ${row.slug}::text)`,
    ),
    sql`, `,
  )
  const written = db.execute(sql`
    insert into ${categoryTranslation} (category_id, locale, name, description, slug)
    select ${categoryId}::uuid, incoming.locale, incoming.name, incoming.description, incoming.slug
    from (values ${incoming}) as incoming(locale, name, description, slug)
    where not exists (${takenSlugs(categoryId, translations)})
    on conflict (category_id, locale) do update
    set name = excluded.name, description = excluded.description, slug = excluded.slug
    returning category_id
  `)
  try {
    return (await written).rows.length > 0 ? 'applied' : 'slug-taken'
  } catch (error) {
    return outcomeOf(error, {
      [CONSTRAINT.categorySlug]: 'slug-taken',
      [CONSTRAINT.categoryOfTranslation]: 'not-found',
    })
  }
}
