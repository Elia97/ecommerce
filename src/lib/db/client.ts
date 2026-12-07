import { getSecret } from 'astro:env/server'
import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'

import { schema } from './schema'

function create(url: string) {
  return drizzle(neon(url), { schema })
}

export type Db = ReturnType<typeof create>

let db: Db | undefined

export function getDb(): Db {
  if (db) return db
  const url = getSecret('DATABASE_URL')
  if (!url) throw new Error('DATABASE_URL unset — the database is not configured')
  db = create(url)
  return db
}
