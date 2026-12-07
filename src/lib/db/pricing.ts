import { sql } from 'drizzle-orm'

import type { Db } from '@/lib/db/client'
import { price, priceList, userPriceList } from '@/lib/db/schema/pricing'

type Money = { amountCents: number; currency: string }

type ResolvedPriceList = { id: string; code: string; currency: string }

export async function resolvePriceList(db: Db, userId: string | null): Promise<ResolvedPriceList | null> {
  const { rows } = await db.execute<ResolvedPriceList>(sql`
    select ${priceList.id}, ${priceList.code}, ${priceList.currency}
    from ${priceList}
    left join ${userPriceList}
      on ${userPriceList.priceListId} = ${priceList.id} and ${userPriceList.userId} = ${userId}
    where ${userPriceList.userId} is not null or ${priceList.isDefault}
    order by (${userPriceList.userId} is null)
    limit 1
  `)
  return rows[0] ?? null
}

export async function priceFor(db: Db, list: ResolvedPriceList, variantId: string): Promise<Money | null> {
  const { rows } = await db.execute<{ amount_cents: number }>(sql`
    select ${price.amountCents}
    from ${price}
    where ${price.priceListId} = ${list.id} and ${price.variantId} = ${variantId}
  `)
  const row = rows[0]
  return row ? { amountCents: row.amount_cents, currency: list.currency } : null
}
