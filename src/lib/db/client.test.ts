import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const neon = vi.fn((url: string) => ({ url }))
const drizzle = vi.fn((sql: unknown) => ({ sql }))

vi.mock('@neondatabase/serverless', () => ({ neon }))
vi.mock('drizzle-orm/neon-http', () => ({ drizzle }))

async function freshGetDb() {
  vi.resetModules()
  return (await import('@/lib/db/client')).getDb
}

beforeEach(() => {
  neon.mockClear()
  drizzle.mockClear()
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('getDb', () => {
  it('builds the client from DATABASE_URL', async () => {
    vi.stubEnv('DATABASE_URL', 'postgres://example.test/db?sslmode=require')
    const getDb = await freshGetDb()
    getDb()
    expect(neon).toHaveBeenCalledWith('postgres://example.test/db?sslmode=require')
    expect(drizzle).toHaveBeenCalledOnce()
  })

  it('builds it once and reuses it', async () => {
    vi.stubEnv('DATABASE_URL', 'postgres://example.test/db')
    const getDb = await freshGetDb()
    expect(getDb()).toBe(getDb())
    expect(drizzle).toHaveBeenCalledOnce()
  })

  it('refuses to connect without the key instead of returning something broken', async () => {
    vi.stubEnv('DATABASE_URL', '')
    const getDb = await freshGetDb()
    expect(() => getDb()).toThrow('DATABASE_URL unset')
    expect(neon).not.toHaveBeenCalled()
  })

  it('does not touch the database at import time', async () => {
    vi.stubEnv('DATABASE_URL', 'postgres://example.test/db')
    await freshGetDb()
    expect(neon).not.toHaveBeenCalled()
  })
})
