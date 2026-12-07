import { sql } from 'drizzle-orm'

import type { Db } from '@/lib/db/client'
import { carrier } from '@/lib/db/schema/shipping'
import { isUuid } from '@/lib/db/uuid'

export type CarrierRow = { id: string; code: string; name: string; trackingUrl: string | null }

type CarrierFields = { name: string; trackingUrl: string | null }

type CarrierSqlRow = { id: string; code: string; name: string; tracking_url: string | null }

export async function listCarriers(db: Db): Promise<CarrierRow[]> {
  const { rows } = await db.execute<CarrierSqlRow>(sql`
    select ${carrier.id}, ${carrier.code}, ${carrier.name}, ${carrier.trackingUrl}
    from ${carrier}
    order by ${carrier.name}
  `)
  return rows.map((row) => ({ id: row.id, code: row.code, name: row.name, trackingUrl: row.tracking_url }))
}

export async function carrierExists(db: Db, id: string): Promise<boolean> {
  if (!isUuid(id)) return false
  const { rows } = await db.execute(sql`select 1 from ${carrier} where ${carrier.id} = ${id}`)
  return rows.length > 0
}

export async function createCarrier(
  db: Db,
  { code, name, trackingUrl }: CarrierFields & { code: string },
): Promise<'applied' | 'code-taken'> {
  const { rows } = await db.execute(sql`
    insert into ${carrier} (code, name, tracking_url)
    values (${code}, ${name}, ${trackingUrl})
    on conflict (code) do nothing
    returning ${carrier.id}
  `)
  return rows.length > 0 ? 'applied' : 'code-taken'
}

export async function updateCarrier(db: Db, id: string, { name, trackingUrl }: CarrierFields): Promise<boolean> {
  const { rows } = await db.execute(sql`
    update ${carrier} set name = ${name}, tracking_url = ${trackingUrl}, updated_at = now()
    where ${carrier.id} = ${id}
    returning ${carrier.id}
  `)
  return rows.length > 0
}
