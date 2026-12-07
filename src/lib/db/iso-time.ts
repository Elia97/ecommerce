import { type SQL, sql } from 'drizzle-orm'
import type { PgColumn } from 'drizzle-orm/pg-core'

// `db.execute()` riceve i timestamp come testo: drizzle-orm/neon-http/driver.js registra un parser identità.
// `at time zone 'UTC'` dà l'istante giusto solo su `timestamptz`; su un `timestamp` nudo converte nel verso opposto.
export function isoUtc(column: PgColumn): SQL {
  return sql`to_char(${column} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`
}
