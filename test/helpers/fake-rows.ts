import type { NeonQueryFunction } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import { vi } from 'vitest'

import { schema } from '@/lib/db/schema'

type Row = Record<string, unknown>

export type Call = { text: string; params: unknown[] }

type QueryResult = { rows: Row[] }

// Il driver legge `client.query ?? client` e chiama `client.transaction` per db.batch(), come con `neon()`.
export function rowsHarness(answer: (text: string, params: unknown[]) => Row[]) {
  const calls: Call[] = []
  const query = (text: string, params: unknown[]): Promise<QueryResult> => {
    calls.push({ text, params })
    return Promise.resolve({ rows: answer(text, params) })
  }
  const client = Object.assign(query, {
    transaction: vi.fn((items: Promise<QueryResult>[]) => Promise.all(items)),
  })
  const db = drizzle(client as unknown as NeonQueryFunction<false, false>, { schema })
  return { calls, client, db }
}

export function lastCall(calls: Call[]): Call {
  const call = calls.at(-1)
  if (!call) throw new Error('no statement was sent')
  return call
}

export function postgresError(code: string, constraint: string): Error {
  return Object.assign(new Error(`violates ${constraint}`), { code, constraint })
}
