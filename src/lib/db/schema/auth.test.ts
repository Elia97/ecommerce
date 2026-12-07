import { getAuthTables } from 'better-auth/db'
import { getTableColumns, getTableName } from 'drizzle-orm'
import { getTableConfig } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import { account, authSchema, session, user, verification } from '@/lib/db/schema/auth'

const expected = getAuthTables({ user: { additionalFields: { role: { type: 'string', input: false } } } })

const TABLES = [
  ['user', user],
  ['session', session],
  ['account', account],
  ['verification', verification],
] as const

describe('the authentication schema', () => {
  it('exports the four tables Better Auth requires', () => {
    expect(Object.keys(authSchema).sort()).toEqual(['account', 'session', 'user', 'verification'])
  })

  it.each(TABLES)('%s carries the id and exactly the fields Better Auth reads and writes', (name, table) => {
    const fields = Object.keys(expected[name]?.fields ?? {})
    expect(Object.keys(getTableColumns(table)).sort()).toEqual(['id', ...fields].sort())
  })

  it.each(TABLES)('%s keeps the table and column names Better Auth looks up', (name, table) => {
    expect(getTableName(table)).toBe(expected[name]?.modelName)
    for (const [key, column] of Object.entries(getTableColumns(table))) expect(column.name).toBe(key)
  })

  it('gives a role to every user, the customer one unless the staff assigns another', () => {
    expect(getTableColumns(user).role.notNull).toBe(true)
    expect(getTableColumns(user).role.default).toBe('customer')
  })

  it.each([
    ['session', session],
    ['account', account],
  ])('%s points at user.id and goes away with it', (_name, table) => {
    const [foreignKey] = getTableConfig(table).foreignKeys
    const reference = foreignKey?.reference()
    expect(reference?.foreignTable).toBe(user)
    expect(reference?.foreignColumns.map((column) => column.name)).toEqual(['id'])
    expect(foreignKey?.onDelete).toBe('cascade')
  })
})
