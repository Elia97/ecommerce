import { journalTags } from '@test/helpers/drizzle-tables'
import { openTestDb, testDatabaseUrl } from '@test/helpers/neon-branch'
import { sql } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'

const url = testDatabaseUrl()

describe.skipIf(!url)('the test branch', () => {
  it('carries every migration in the journal, applied by db:migrate', async () => {
    const db = openTestDb(url ?? '')
    const { rows } = await db.execute<{ applied: number }>(
      sql`select count(*)::int as applied from drizzle.__drizzle_migrations`,
    )
    expect(rows[0]?.applied).toBe(journalTags().length)
  })
})
