import { sql } from 'drizzle-orm'

import type { Db } from '@/lib/db/client'
import { product, productTranslation, productVariant } from '@/lib/db/schema/catalog'
import type { Locale } from '@/lib/db/schema/columns'
import { isUuid } from '@/lib/db/uuid'
import { insertCombinations } from '@/lib/db/variants'
import { CONSTRAINT, outcomeOf } from '@/lib/db/violations'

export type ProductTranslationInput = {
  locale: Locale
  name: string
  summary: string | null
  description: string | null
  slug: string
}

type NewProduct = { code: string; position: number; translations: readonly ProductTranslationInput[] }

type ProductInput = NewProduct & { isPublished: boolean }

type ProductSummary = {
  id: string
  code: string
  name: string
  variantCount: number
  position: number
  isPublished: boolean
  locales: Locale[]
}

type ProductDetail = Omit<ProductInput, 'translations'> & {
  id: string
  translations: ProductTranslationInput[]
}

type ProductHead = { id: string; code: string; position: number; is_published: boolean }

type ProductConflict = 'code-taken' | 'slug-taken'

const PRODUCT_CONFLICTS = {
  [CONSTRAINT.productCode]: 'code-taken',
  [CONSTRAINT.productSlug]: 'slug-taken',
} as const

function translationStatement(db: Db, productId: string, rows: readonly ProductTranslationInput[]) {
  const values = sql.join(
    rows.map((row) => sql`(${productId}, ${row.locale}, ${row.name}, ${row.summary}, ${row.description}, ${row.slug})`),
    sql`, `,
  )
  return db.execute(sql`
    insert into ${productTranslation} (product_id, locale, name, summary, description, slug)
    values ${values}
    on conflict (product_id, locale) do update
    set name = excluded.name, summary = excluded.summary, description = excluded.description, slug = excluded.slug
  `)
}

function translationStatements(db: Db, id: string, rows: readonly ProductTranslationInput[]) {
  return rows.length > 0 ? [translationStatement(db, id, rows)] : []
}

export async function listProducts(db: Db, locale: Locale): Promise<ProductSummary[]> {
  const { rows } = await db.execute<{
    id: string
    code: string
    name: string
    variant_count: number
    position: number
    is_published: boolean
    locales: Locale[]
  }>(sql`
    select
      ${product.id},
      ${product.code},
      coalesce(${productTranslation.name}, ${product.code}) as name,
      count(${productVariant.id})::int as variant_count,
      ${product.position},
      ${product.isPublished},
      coalesce(
        (select json_agg(translated.locale) from ${productTranslation} translated where translated.product_id = ${product.id}),
        '[]'::json
      ) as locales
    from ${product}
    left join ${productTranslation}
      on ${productTranslation.productId} = ${product.id} and ${productTranslation.locale} = ${locale}
    left join ${productVariant} on ${productVariant.productId} = ${product.id}
    group by ${product.id}, ${productTranslation.name}
    order by ${product.position}, ${product.code}
  `)
  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    variantCount: row.variant_count,
    position: row.position,
    isPublished: row.is_published,
    locales: row.locales,
  }))
}

export async function getProduct(db: Db, id: string): Promise<ProductDetail | null> {
  if (!isUuid(id)) return null
  const [head, translations] = await db.batch([
    db.execute<ProductHead>(sql`
      select ${product.id}, ${product.code}, ${product.position}, ${product.isPublished}
      from ${product}
      where ${product.id} = ${id}
    `),
    db.execute<ProductTranslationInput>(sql`
      select ${productTranslation.locale}, ${productTranslation.name}, ${productTranslation.summary},
        ${productTranslation.description}, ${productTranslation.slug}
      from ${productTranslation}
      where ${productTranslation.productId} = ${id}
      order by ${productTranslation.locale}
    `),
  ])
  const row = head.rows[0]
  if (!row) return null
  return {
    id: row.id,
    code: row.code,
    position: row.position,
    isPublished: row.is_published,
    translations: translations.rows,
  }
}

export async function createProduct(
  db: Db,
  input: NewProduct,
): Promise<{ id: string } | ProductConflict | 'sku-taken'> {
  const id = crypto.randomUUID()
  const head = db.execute(sql`
    insert into ${product} (id, code, position) values (${id}, ${input.code}, ${input.position})
  `)
  const single = insertCombinations(db, { productId: id, productCode: input.code, sizes: [], colors: [] })
  try {
    await db.batch([head, ...translationStatements(db, id, input.translations), single])
  } catch (error) {
    return outcomeOf(error, { ...PRODUCT_CONFLICTS, [CONSTRAINT.sku]: 'sku-taken' })
  }
  return { id }
}

export async function updateProduct(
  db: Db,
  id: string,
  input: ProductInput,
): Promise<'applied' | 'not-found' | ProductConflict> {
  if (!isUuid(id)) return 'not-found'
  const head = db.execute(sql`
    update ${product}
    set code = ${input.code}, position = ${input.position}, is_published = ${input.isPublished}, updated_at = now()
    where ${product.id} = ${id}
    returning ${product.id}
  `)
  try {
    const [updated] = await db.batch([head, ...translationStatements(db, id, input.translations)])
    return updated.rows.length > 0 ? 'applied' : 'not-found'
  } catch (error) {
    return outcomeOf(error, { ...PRODUCT_CONFLICTS, [CONSTRAINT.productOfTranslation]: 'not-found' })
  }
}
