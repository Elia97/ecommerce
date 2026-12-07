import { sql } from 'drizzle-orm'

import type { Db } from '@/lib/db/client'
import { category } from '@/lib/db/schema/catalog'
import type { Locale } from '@/lib/db/schema/columns'
import { categoryTranslation, productCategory } from '@/lib/db/schema/taxonomy'
import { CONSTRAINT, outcomeOf } from '@/lib/db/violations'

type CategoryChoice = { id: string; code: string; name: string }

function choiceColumns() {
  return sql`${category.id}, ${category.code}, coalesce(${categoryTranslation.name}, ${category.code}) as name`
}

function namedIn(locale: Locale) {
  return sql`left join ${categoryTranslation} on ${categoryTranslation.categoryId} = ${category.id} and ${categoryTranslation.locale} = ${locale}`
}

export async function listCategoryChoices(db: Db, locale: Locale): Promise<CategoryChoice[]> {
  const { rows } = await db.execute<CategoryChoice>(sql`
    select ${choiceColumns()}
    from ${category}
    ${namedIn(locale)}
    order by ${category.position}, ${category.code}
  `)
  return rows
}

export async function listCategoryLinks(db: Db, productId: string, locale: Locale): Promise<CategoryChoice[]> {
  const { rows } = await db.execute<CategoryChoice>(sql`
    select ${choiceColumns()}
    from ${productCategory}
    join ${category} on ${category.id} = ${productCategory.categoryId}
    ${namedIn(locale)}
    where ${productCategory.productId} = ${productId}
    order by ${productCategory.position}, ${category.code}
  `)
  return rows
}

function purgeStatement(db: Db, productId: string) {
  return db.execute(sql`delete from ${productCategory} where ${productCategory.productId} = ${productId}`)
}

function insertStatement(db: Db, productId: string, categoryIds: readonly string[]) {
  const values = sql.join(
    categoryIds.map((categoryId, position) => sql`(${productId}, ${categoryId}, ${position})`),
    sql`, `,
  )
  return db.execute(sql`
    insert into ${productCategory} (product_id, category_id, position) values ${values}
  `)
}

export async function saveCategoryLinks(
  db: Db,
  productId: string,
  categoryIds: readonly string[],
): Promise<'applied' | 'not-found'> {
  const purge = purgeStatement(db, productId)
  if (categoryIds.length === 0) {
    await purge
    return 'applied'
  }
  try {
    await db.batch([purge, insertStatement(db, productId, categoryIds)])
  } catch (error) {
    return outcomeOf(error, { [CONSTRAINT.productOfLink]: 'not-found', [CONSTRAINT.categoryOfLink]: 'not-found' })
  }
  return 'applied'
}
