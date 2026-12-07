import { sql } from 'drizzle-orm'

import type { Db } from '@/lib/db/client'
import { category, product, productTranslation } from '@/lib/db/schema/catalog'
import type { Locale } from '@/lib/db/schema/columns'
import { categoryTranslation } from '@/lib/db/schema/taxonomy'
import { SITE } from '@/lib/site'

type LocaleSlugs = Partial<Record<Locale, string>>

type CatalogSlugs = { categories: LocaleSlugs[]; products: LocaleSlugs[] }

type SlugRow = { id: string; locale: string; slug: string }

function isSiteLocale(code: string): code is Locale {
  return Object.hasOwn(SITE.localeTags, code)
}

function slugsById(rows: readonly SlugRow[]): LocaleSlugs[] {
  const routed = rows.filter((row) => isSiteLocale(row.locale))
  const groups = Map.groupBy(routed, (row) => row.id)
  return [...groups.values()].map((group) => Object.fromEntries(group.map((row) => [row.locale, row.slug])))
}

export async function listCatalogSlugs(db: Db): Promise<CatalogSlugs> {
  const [categories, products] = await db.batch([
    db.execute<SlugRow>(sql`
      select ${categoryTranslation.categoryId} as id, ${categoryTranslation.locale}, ${categoryTranslation.slug}
      from ${categoryTranslation}
      join ${category} on ${category.id} = ${categoryTranslation.categoryId}
      order by ${category.position}, ${category.code}, ${categoryTranslation.locale}
    `),
    db.execute<SlugRow>(sql`
      select ${productTranslation.productId} as id, ${productTranslation.locale}, ${productTranslation.slug}
      from ${productTranslation}
      join ${product} on ${product.id} = ${productTranslation.productId}
      where ${product.isPublished}
      order by ${product.position}, ${product.code}, ${productTranslation.locale}
    `),
  ])
  return { categories: slugsById(categories.rows), products: slugsById(products.rows) }
}
