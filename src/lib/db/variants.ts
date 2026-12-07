import { sql } from 'drizzle-orm'
import type { PgColumn } from 'drizzle-orm/pg-core'

import type { Db } from '@/lib/db/client'
import type { AxisRow } from '@/lib/db/palette'
import { color, product, productVariant, size } from '@/lib/db/schema/catalog'
import { price } from '@/lib/db/schema/pricing'
import { CONSTRAINT, outcomeOf } from '@/lib/db/violations'

type GridCell = {
  variantId: string
  sizeId: string | null
  colorId: string | null
  sku: string
  amountCents: number | null
}

type Grid = { sizes: AxisRow[]; colors: AxisRow[]; cells: GridCell[] }

type AxesParams = {
  productId: string
  sizes: readonly AxisRow[]
  colors: readonly AxisRow[]
}

type SyncParams = AxesParams & { productCode: string }

type CellRow = {
  variant_id: string
  size_id: string | null
  color_id: string | null
  sku: string
  amount_cents: number | null
}

function cellsStatement(db: Db, productId: string, priceListId: string) {
  return db.execute<CellRow>(sql`
    select
      ${productVariant.id} as variant_id,
      ${productVariant.sizeId},
      ${productVariant.colorId},
      ${productVariant.sku},
      ${price.amountCents}
    from ${productVariant}
    left join ${price}
      on ${price.variantId} = ${productVariant.id} and ${price.priceListId} = ${priceListId}
    where ${productVariant.productId} = ${productId}
    order by ${productVariant.position}, ${productVariant.sku}
  `)
}

function axisStatement(db: Db, table: typeof size | typeof color, key: PgColumn, productId: string) {
  return db.execute<AxisRow>(sql`
    select id, code
    from ${table}
    where id in (select ${key} from ${productVariant} where ${productVariant.productId} = ${productId})
    order by position, code
  `)
}

function toCell(row: CellRow): GridCell {
  return {
    variantId: row.variant_id,
    sizeId: row.size_id,
    colorId: row.color_id,
    sku: row.sku,
    amountCents: row.amount_cents,
  }
}

export async function readGrid(db: Db, productId: string, priceListId: string): Promise<Grid> {
  const [cells, sizes, colors] = await db.batch([
    cellsStatement(db, productId, priceListId),
    axisStatement(db, size, productVariant.sizeId, productId),
    axisStatement(db, color, productVariant.colorId, productId),
  ])
  return { sizes: sizes.rows, colors: colors.rows, cells: cells.rows.map(toCell) }
}

export async function readAxes(db: Db, productId: string): Promise<Pick<Grid, 'sizes' | 'colors'>> {
  const [sizes, colors] = await db.batch([
    axisStatement(db, size, productVariant.sizeId, productId),
    axisStatement(db, color, productVariant.colorId, productId),
  ])
  return { sizes: sizes.rows, colors: colors.rows }
}

function skuFor(productCode: string, axes: readonly (AxisRow | null)[]) {
  const parts = axes.filter((axis) => axis !== null).map((axis) => axis.code)
  return [productCode, ...parts].join('-').toUpperCase()
}

function combinations({ sizes, colors }: SyncParams) {
  const rows: readonly (AxisRow | null)[] = sizes.length > 0 ? sizes : [null]
  const columns: readonly (AxisRow | null)[] = colors.length > 0 ? colors : [null]
  return rows.flatMap((row) => columns.map((column) => [row, column] as const))
}

function withExisting(existing: readonly AxisRow[], wanted: readonly AxisRow[]): AxisRow[] {
  const known = new Set(existing.map((row) => row.id))
  return [...existing, ...wanted.filter((row) => !known.has(row.id))]
}

export function insertCombinations(db: Db, params: SyncParams) {
  const values = sql.join(
    combinations(params).map(([row, column]) => {
      const sku = skuFor(params.productCode, [row, column])
      const id = crypto.randomUUID()
      return sql`(${id}, ${params.productId}, ${row?.id ?? null}, ${column?.id ?? null}, ${sku})`
    }),
    sql`, `,
  )
  return db.execute(sql`
    insert into ${productVariant} (id, product_id, size_id, color_id, sku)
    values ${values}
    on conflict (product_id, size_id, color_id) do nothing
    returning id
  `)
}

function dropIncomplete(db: Db, { productId, sizes, colors }: SyncParams) {
  const missing = [
    ...(sizes.length > 0 ? [sql`${productVariant.sizeId} is null`] : []),
    ...(colors.length > 0 ? [sql`${productVariant.colorId} is null`] : []),
  ]
  if (missing.length === 0) return []
  return [
    db.execute(sql`
      delete from ${productVariant}
      where ${productVariant.productId} = ${productId} and (${sql.join(missing, sql` or `)})
    `),
  ]
}

function codeStatement(db: Db, productId: string) {
  return db.execute<{ code: string }>(sql`select ${product.code} from ${product} where ${product.id} = ${productId}`)
}

export async function syncGrid(db: Db, params: AxesParams): Promise<{ created: number } | 'not-found' | 'sku-taken'> {
  const [head, sizes, colors] = await db.batch([
    codeStatement(db, params.productId),
    axisStatement(db, size, productVariant.sizeId, params.productId),
    axisStatement(db, color, productVariant.colorId, params.productId),
  ])
  const productCode = head.rows[0]?.code
  if (productCode === undefined) return 'not-found'
  const full = {
    productId: params.productId,
    productCode,
    sizes: withExisting(sizes.rows, params.sizes),
    colors: withExisting(colors.rows, params.colors),
  }
  try {
    const [inserted] = await db.batch([insertCombinations(db, full), ...dropIncomplete(db, full)])
    return { created: inserted.rows.length }
  } catch (error) {
    return outcomeOf(error, { [CONSTRAINT.sku]: 'sku-taken', [CONSTRAINT.productOfVariant]: 'not-found' })
  }
}
