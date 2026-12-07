import { sql } from 'drizzle-orm'

import type { Db } from '@/lib/db/client'
import { productVariant } from '@/lib/db/schema/catalog'
import { price } from '@/lib/db/schema/pricing'

type CellEdit = { variantId: string; sku?: string; amountCents?: number | null }

type SkuEdit = CellEdit & { sku: string }

type PricedEdit = CellEdit & { amountCents: number }

function skuStatement(db: Db, edits: readonly SkuEdit[]) {
  const values = sql.join(
    edits.map((edit) => sql`(${edit.variantId}::uuid, ${edit.sku}::text)`),
    sql`, `,
  )
  return db.execute(sql`
    update ${productVariant}
    set sku = cell.sku, updated_at = now()
    from (values ${values}) as cell(id, sku)
    where ${productVariant.id} = cell.id
  `)
}

function priceStatement(db: Db, priceListId: string, edits: readonly PricedEdit[]) {
  const values = sql.join(
    edits.map((edit) => sql`(${priceListId}, ${edit.variantId}, ${edit.amountCents})`),
    sql`, `,
  )
  return db.execute(sql`
    insert into ${price} (price_list_id, variant_id, amount_cents)
    values ${values}
    on conflict (price_list_id, variant_id) do update set amount_cents = excluded.amount_cents, updated_at = now()
  `)
}

function unpriceStatement(db: Db, priceListId: string, edits: readonly CellEdit[]) {
  const variants = sql.join(
    edits.map((edit) => sql`${edit.variantId}`),
    sql`, `,
  )
  return db.execute(sql`
    delete from ${price}
    where ${price.priceListId} = ${priceListId} and ${price.variantId} in (${variants})
  `)
}

function hasSku(edit: CellEdit): edit is SkuEdit {
  return edit.sku !== undefined
}

function isPriced(edit: CellEdit): edit is PricedEdit {
  return typeof edit.amountCents === 'number'
}

export async function saveGrid(db: Db, priceListId: string, edits: readonly CellEdit[]): Promise<void> {
  const renamed = edits.filter(hasSku)
  const priced = edits.filter(isPriced)
  const unpriced = edits.filter((edit) => edit.amountCents === null)
  const writes = [
    ...(renamed.length > 0 ? [skuStatement(db, renamed)] : []),
    ...(priced.length > 0 ? [priceStatement(db, priceListId, priced)] : []),
    ...(unpriced.length > 0 ? [unpriceStatement(db, priceListId, unpriced)] : []),
  ]
  const [first, ...rest] = writes
  if (!first) return
  await db.batch([first, ...rest])
}
