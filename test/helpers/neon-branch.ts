import { readFileSync } from 'node:fs'
import process from 'node:process'
import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'

import { schema } from '@/lib/db/schema'

// vitest versa in `process.env` solo le variabili di `.env` col prefisso di Vite, e questa non ce l'ha.
export function testDatabaseUrl(): string | undefined {
  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL
  try {
    return readFileSync('.env', 'utf8').match(/^TEST_DATABASE_URL="?([^"\n]+)/m)?.[1]
  } catch {
    return undefined
  }
}

export function openTestDb(url: string) {
  return drizzle(neon(url), { schema })
}
