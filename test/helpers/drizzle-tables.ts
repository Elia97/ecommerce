import { readdirSync, readFileSync } from 'node:fs'
import { getTableConfig, PgDialect } from 'drizzle-orm/pg-core'

type Table = Parameters<typeof getTableConfig>[0]

export function foreignKey(table: Table, column: string) {
  return getTableConfig(table).foreignKeys.find((fk) => fk.reference().columns.some((c) => c.name === column))
}

export function indexedColumns(table: Table, name: string) {
  const columns = getTableConfig(table).indexes.find((i) => i.config.name === name)?.config.columns ?? []
  return columns.map((c) => ('name' in c ? c.name : undefined))
}

export function uniqueOn(table: Table, count: number) {
  return getTableConfig(table).uniqueConstraints.find((c) => c.columns.length === count)
}

export function checkSql(table: Table, name: string) {
  const found = getTableConfig(table).checks.find((c) => c.name === name)
  return found ? new PgDialect().sqlToQuery(found.value).sql : ''
}

export function migrations(): [name: string, text: string][] {
  return readdirSync('drizzle')
    .filter((name) => name.endsWith('.sql'))
    .sort()
    .map((name) => [name, readFileSync(`drizzle/${name}`, 'utf8')])
}

export function journalTags(): string[] {
  const journal: { entries: { tag: string }[] } = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8'))
  return journal.entries.map((entry) => entry.tag)
}

export function checkNames(table: Table) {
  return getTableConfig(table).checks.map((c) => c.name)
}

export function latestMigrationWith(marker: string): string | undefined {
  return migrations()
    .map(([, text]) => text)
    .reverse()
    .find((migration) => migration.includes(marker))
}
