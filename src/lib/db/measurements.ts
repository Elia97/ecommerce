import { sql } from 'drizzle-orm'

import type { Db } from '@/lib/db/client'
import type { MeasurementKind } from '@/lib/db/measurement-kinds'
import type { AxisRow } from '@/lib/db/palette'
import { productVariant, size } from '@/lib/db/schema/catalog'
import { productMeasurement } from '@/lib/db/schema/measurement'
import { CONSTRAINT, outcomeOf } from '@/lib/db/violations'

type MeasurementInput = { sizeId: string | null; kind: MeasurementKind; valueMm: number }

export async function listMeasurementSizes(db: Db, productId: string): Promise<AxisRow[]> {
  const { rows } = await db.execute<AxisRow>(sql`
    select ${size.id}, ${size.code}
    from ${size}
    where ${size.id} in (
      select ${productVariant.sizeId} from ${productVariant} where ${productVariant.productId} = ${productId}
      union
      select ${productMeasurement.sizeId} from ${productMeasurement} where ${productMeasurement.productId} = ${productId}
    )
    order by ${size.position}, ${size.code}
  `)
  return rows
}

export async function listMeasurements(db: Db, productId: string): Promise<MeasurementInput[]> {
  const { rows } = await db.execute<{ size_id: string | null; kind: MeasurementKind; value_mm: number }>(sql`
    select ${productMeasurement.sizeId}, ${productMeasurement.kind}, ${productMeasurement.valueMm}
    from ${productMeasurement}
    where ${productMeasurement.productId} = ${productId}
    order by ${productMeasurement.position}, ${productMeasurement.kind}
  `)
  return rows.map((row) => ({ sizeId: row.size_id, kind: row.kind, valueMm: row.value_mm }))
}

function purgeStatement(db: Db, productId: string) {
  return db.execute(sql`delete from ${productMeasurement} where ${productMeasurement.productId} = ${productId}`)
}

function insertStatement(db: Db, productId: string, rows: readonly MeasurementInput[]) {
  const values = sql.join(
    rows.map(
      (row, position) =>
        sql`(${crypto.randomUUID()}, ${productId}, ${row.sizeId}, ${row.kind}, ${row.valueMm}, ${position})`,
    ),
    sql`, `,
  )
  return db.execute(sql`
    insert into ${productMeasurement} (id, product_id, size_id, kind, value_mm, position) values ${values}
  `)
}

export async function saveMeasurements(
  db: Db,
  productId: string,
  rows: readonly MeasurementInput[],
): Promise<'applied' | 'not-found'> {
  const purge = purgeStatement(db, productId)
  if (rows.length === 0) {
    await purge
    return 'applied'
  }
  try {
    await db.batch([purge, insertStatement(db, productId, rows)])
  } catch (error) {
    return outcomeOf(error, {
      [CONSTRAINT.productOfMeasurement]: 'not-found',
      [CONSTRAINT.sizeOfMeasurement]: 'not-found',
    })
  }
  return 'applied'
}
