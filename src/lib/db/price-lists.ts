import { sql } from 'drizzle-orm'

import type { Db } from '@/lib/db/client'
import { price, priceList, userPriceList } from '@/lib/db/schema/pricing'

type PriceListRow = { id: string; code: string; currency: string; isDefault: boolean }

type PriceListUsage = { id: string; prices: number; assignments: number }

type PriceListFields = { code: string; currency: string }

export async function listPriceLists(db: Db): Promise<PriceListRow[]> {
  const { rows } = await db.execute<{ id: string; code: string; currency: string; is_default: boolean }>(sql`
    select ${priceList.id}, ${priceList.code}, ${priceList.currency}, ${priceList.isDefault}
    from ${priceList}
    order by ${priceList.isDefault} desc, ${priceList.code}
  `)
  return rows.map((row) => ({ id: row.id, code: row.code, currency: row.currency, isDefault: row.is_default }))
}

export async function listPriceListUsage(db: Db): Promise<PriceListUsage[]> {
  const { rows } = await db.execute<PriceListUsage>(sql`
    select
      ${priceList.id},
      (select count(*)::int from ${price} where ${price.priceListId} = ${priceList.id}) as prices,
      (select count(*)::int from ${userPriceList} where ${userPriceList.priceListId} = ${priceList.id}) as assignments
    from ${priceList}
  `)
  return rows
}

function lockStatement(db: Db) {
  return db.execute(sql`lock table ${priceList} in share row exclusive mode`)
}

export async function createPriceList(db: Db, { code, currency }: PriceListFields): Promise<'applied' | 'code-taken'> {
  const [, inserted] = await db.batch([
    lockStatement(db),
    db.execute(sql`
      insert into ${priceList} (code, currency, is_default)
      values (${code}, ${currency}, not exists (select 1 from ${priceList} where ${priceList.isDefault}))
      on conflict (code) do nothing
      returning ${priceList.id}
    `),
  ])
  return inserted.rows.length > 0 ? 'applied' : 'code-taken'
}

export async function updatePriceList(
  db: Db,
  id: string,
  { code, currency }: PriceListFields,
): Promise<'applied' | 'code-taken' | 'refused'> {
  const [, updated, clash] = await db.batch([
    lockStatement(db),
    db.execute(sql`
      update ${priceList} set code = ${code}, currency = ${currency}, updated_at = now()
      where ${priceList.id} = ${id}
        and not exists (select 1 from ${priceList} taken where taken.code = ${code} and taken.id <> ${id})
        and (${priceList.currency} = ${currency} or not exists (select 1 from ${price} where ${price.priceListId} = ${id}))
      returning ${priceList.id}
    `),
    db.execute(
      sql`select ${priceList.id} from ${priceList} where ${priceList.code} = ${code} and ${priceList.id} <> ${id}`,
    ),
  ])
  if (updated.rows.length > 0) return 'applied'
  return clash.rows.length > 0 ? 'code-taken' : 'refused'
}

// Postgres controlla l'indice unico riga per riga: in un'istruzione sola, togliere e mettere il segno
// solleva `23505` a seconda dell'ordine fisico delle righe.
export async function setDefaultPriceList(db: Db, id: string): Promise<boolean> {
  const [, , made] = await db.batch([
    lockStatement(db),
    db.execute(sql`
      update ${priceList} set is_default = false, updated_at = now()
      where ${priceList.isDefault} and ${priceList.id} <> ${id}
        and exists (select 1 from ${priceList} wanted where wanted.id = ${id})
    `),
    db.execute(sql`
      update ${priceList} set is_default = true, updated_at = now()
      where ${priceList.id} = ${id}
      returning ${priceList.id}
    `),
  ])
  return made.rows.length > 0
}

export async function removePriceList(db: Db, id: string): Promise<boolean> {
  const [, removed] = await db.batch([
    lockStatement(db),
    db.execute(sql`
      delete from ${priceList}
      where ${priceList.id} = ${id}
        and not exists (select 1 from ${price} where ${price.priceListId} = ${id})
        and not exists (select 1 from ${userPriceList} where ${userPriceList.priceListId} = ${id})
        and (not ${priceList.isDefault} or not exists (select 1 from ${priceList} rest where rest.id <> ${id}))
      returning ${priceList.id}
    `),
  ])
  return removed.rows.length > 0
}
