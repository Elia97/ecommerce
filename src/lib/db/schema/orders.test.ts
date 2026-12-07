import { checkNames, checkSql, foreignKey, indexedColumns, latestMigrationWith } from '@test/helpers/drizzle-tables'
import { getTableColumns, getTableName } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'

import { productVariant } from '@/lib/db/schema/catalog'
import {
  ORDER_STATUSES,
  ORDER_TRANSITIONS,
  order,
  orderLine,
  ordersSchema,
  orderTransition,
} from '@/lib/db/schema/orders'

const CHECKS = [
  ['order_currency_iso_4217', order],
  ['order_ship_country_iso_3166', order],
  ['order_amounts_positive', order],
  ['order_amounts_add_up', order],
  ['order_billing_all_or_none', order],
  ['order_status_known', order],
  ['order_shipment_complete', order],
  ['order_transition_allowed', orderTransition],
  ['order_line_quantity_positive', orderLine],
  ['order_line_unit_positive', orderLine],
] as const

describe('ordersSchema', () => {
  it('carries the order, the record of its moves and its lines', () => {
    expect(Object.keys(ordersSchema)).toEqual(['order', 'orderTransition', 'orderLine'])
  })

  it.each(Object.entries(ordersSchema))(
    '%s names its columns in snake_case, the way a hand-written query expects',
    (_key, table) => {
      for (const column of Object.values(getTableColumns(table))) expect(column.name).toMatch(/^[a-z]+(_[a-z]+)*$/)
      expect(getTableName(table)).toMatch(/^[a-z]+(_[a-z]+)*$/)
    },
  )

  it('declares its checks by name, so the literal test below cannot pass on a missing one', () => {
    for (const table of [order, orderTransition, orderLine])
      expect(checkNames(table)).toEqual(CHECKS.filter(([, owner]) => owner === table).map(([name]) => name))
  })

  it.each(CHECKS)('builds %s from literals, which a placeholder would leave for nobody to bind', (name, table) => {
    expect(checkSql(table, name)).not.toContain('$1')
  })

  it('stores instants with their time zone, so reading them does not depend on the session', () => {
    expect(getTableColumns(order).createdAt.getSQLType()).toBe('timestamp with time zone')
    expect(getTableColumns(orderTransition).createdAt.getSQLType()).toBe('timestamp with time zone')
  })
})

describe('order', () => {
  it('knows no status of a payment, which the project with the checkout adds', () => {
    expect(ORDER_STATUSES).toEqual(['preparing', 'shipped', 'delivered'])
  })

  it('carries no column of payment, VAT, stock or integrations', () => {
    const names = Object.values(getTableColumns(order)).map((column) => column.name)
    expect(
      names.filter((name) => /payment|paid|refund|vat|tax|warehouse|zoho|checkout|net_|insurance/.test(name)),
    ).toEqual([])
  })

  it('numbers every order once, from a sequence nobody writes by hand', () => {
    const { number } = getTableColumns(order)
    expect([number.generatedIdentity?.type, number.isUnique]).toEqual(['always', true])
  })

  it('has no default status, so whoever creates an order names the one it is born in', () => {
    const { status } = getTableColumns(order)
    expect([status.notNull, status.hasDefault]).toEqual([true, false])
  })

  it('is born complete: contact, shipping address and amounts, with phone and province optional', () => {
    const columns = getTableColumns(order)
    const required = [
      columns.email,
      columns.locale,
      columns.shipFirstName,
      columns.shipCountry,
      columns.currency,
      columns.goodsCents,
      columns.shippingCents,
      columns.totalCents,
    ]
    expect(required.every((column) => column.notNull)).toBe(true)
    expect([columns.phone.notNull, columns.shipProvince.notNull, columns.billCountry.notNull]).toEqual([
      false,
      false,
      false,
    ])
  })
})

describe('order amounts and shipment', () => {
  it('adds goods and shipping up to the total', () => {
    expect(checkSql(order, 'order_amounts_add_up')).toBe(
      '"order"."goods_cents" + "order"."shipping_cents" = "order"."total_cents"',
    )
  })

  it('keeps a carrier that an order still names', () => {
    expect(foreignKey(order, 'carrier_id')?.onDelete).toBe('restrict')
  })

  it('serves the list filtered by status from an index', () => {
    expect(indexedColumns(order, 'order_status_number_idx')).toEqual(['status', 'number'])
  })

  it('names in the latest migration the statuses the code knows, or an insert dies where nothing else looks', () => {
    const migration = latestMigrationWith('"order_status_known"')

    expect(migration).toBeDefined()
    for (const status of ORDER_STATUSES) expect(migration).toContain(`'${status}'`)
  })

  it('refuses in the latest migration a shipped order without carrier or with a blank tracking code', () => {
    expect(latestMigrationWith('order_shipment_complete')).toContain(`btrim("order"."tracking_code") <> ''`)
  })
})

describe('orderTransition', () => {
  it('goes away with the order it describes', () => {
    expect(foreignKey(orderTransition, 'order_id')?.onDelete).toBe('cascade')
  })

  it('names who made the move, and keeps that person while the record needs them', () => {
    expect(getTableColumns(orderTransition).actorId.notNull).toBe(false)
    expect(foreignKey(orderTransition, 'actor_id')?.onDelete).toBe('restrict')
  })

  it('is read per order, in time order, from an index', () => {
    expect(indexedColumns(orderTransition, 'order_transition_order_created_idx')).toEqual(['order_id', 'created_at'])
  })

  it('names in the latest migration every move the code allows, as pairs and not as loose statuses', () => {
    const migration = latestMigrationWith('order_transition_allowed')

    expect(migration).toBeDefined()
    for (const [from, to] of ORDER_TRANSITIONS) expect(migration).toContain(`('${from}', '${to}')`)
  })
})

describe('orderLine', () => {
  it('goes away with its order, and outlives the variant it was sold from', () => {
    expect(foreignKey(orderLine, 'order_id')?.onDelete).toBe('cascade')
    expect(foreignKey(orderLine, 'variant_id')?.onDelete).toBe('set null')
    expect(foreignKey(orderLine, 'variant_id')?.reference().foreignTable).toBe(productVariant)
  })

  it('keeps code, name and price as they were at the sale, whatever the catalogue does later', () => {
    const { sku, name, unitCents, variantId } = getTableColumns(orderLine)
    expect([sku.notNull, name.notNull, unitCents.notNull, variantId.notNull]).toEqual([true, true, true, false])
  })

  it('is read per order from an index', () => {
    expect(indexedColumns(orderLine, 'order_line_order_idx')).toEqual(['order_id'])
  })
})
