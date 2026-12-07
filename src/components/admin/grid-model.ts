import type { Grid, GridCell } from '@/lib/admin/catalog-rows'
import type { AxisRow } from '@/lib/db/palette'
import { POSTGRES_INTEGER_MAX } from '@/lib/db/postgres-integer'

const DECIMALS = 2

const AMOUNT = /^\d+(?:\.\d{1,2})?$/
const WHOLE_UNIT_DIGITS = String(Math.trunc(POSTGRES_INTEGER_MAX / 10 ** DECIMALS)).length - 1

export const PRICE_MAX_LENGTH = WHOLE_UNIT_DIGITS + '.'.length + DECIMALS

type GridModel = {
  rows: AxisRow[]
  columns: AxisRow[]
  cellAt: (rowId: string, columnId: string) => GridCell | undefined
}

const UNSPECIFIED: AxisRow = { id: '', code: '—' }

function axisOrPlaceholder(rows: AxisRow[]): AxisRow[] {
  return rows.length > 0 ? rows : [UNSPECIFIED]
}

function keyOf(sizeId: string | null, colorId: string | null): string {
  return `${sizeId ?? ''}|${colorId ?? ''}`
}

export function buildGridModel({ sizes, colors, cells }: Grid): GridModel {
  const byKey = new Map(cells.map((cell) => [keyOf(cell.sizeId, cell.colorId), cell]))
  return {
    rows: axisOrPlaceholder(sizes),
    columns: axisOrPlaceholder(colors),
    cellAt: (rowId, columnId) => byKey.get(`${rowId}|${columnId}`),
  }
}

export function formatAmount(cents: number | null): string {
  return cents === null ? '' : (cents / 10 ** DECIMALS).toFixed(DECIMALS)
}

export function parseAmountCents(raw: string): number | null | undefined {
  const text = raw.trim().replace(',', '.')
  if (text === '') return null
  if (!AMOUNT.test(text)) return undefined
  const cents = Math.round(Number(text) * 10 ** DECIMALS)
  return cents >= 0 && cents <= POSTGRES_INTEGER_MAX ? cents : undefined
}

export function parseAxisCodes(raw: string): string[] {
  const codes = raw
    .split(/[\n,;]+/)
    .map((code) => code.trim().toUpperCase())
    .filter((code) => code !== '')
  return [...new Set(codes)]
}
