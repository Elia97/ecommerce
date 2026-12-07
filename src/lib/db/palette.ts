import { sql } from 'drizzle-orm'

import type { Db } from '@/lib/db/client'
import { color, size } from '@/lib/db/schema/catalog'

export type AxisRow = { id: string; code: string }

type AxisTable = typeof size | typeof color

async function ensureAxis(db: Db, table: AxisTable, codes: readonly string[]): Promise<AxisRow[]> {
  if (codes.length === 0) return []
  const values = sql.join(
    codes.map((code) => sql`(${code})`),
    sql`, `,
  )
  const wanted = sql.join(
    codes.map((code) => sql`${code}`),
    sql`, `,
  )
  const [, found] = await db.batch([
    db.execute(sql`insert into ${table} (code) values ${values} on conflict (code) do nothing`),
    db.execute<AxisRow>(sql`select id, code from ${table} where code in (${wanted})`),
  ])
  const byCode = new Map(found.rows.map((row) => [row.code, row]))
  return codes.map((code) => byCode.get(code)).filter((row) => row !== undefined)
}

export function ensureSizes(db: Db, codes: readonly string[]): Promise<AxisRow[]> {
  return ensureAxis(db, size, codes)
}

export function ensureColors(db: Db, codes: readonly string[]): Promise<AxisRow[]> {
  return ensureAxis(db, color, codes)
}
