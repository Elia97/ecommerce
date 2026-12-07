import { journalTags, migrations } from '@test/helpers/drizzle-tables'
import { describe, expect, it } from 'vitest'

describe('the migrations', () => {
  it('are exactly the ones the journal lists, which is all drizzle-kit applies', () => {
    expect(migrations().map(([name]) => name)).toEqual(journalTags().map((tag) => `${tag}.sql`))
  })

  it('each bound how long they wait for a lock, before anything else', () => {
    const unbounded = migrations().filter(([, text]) => !text.startsWith("SET LOCAL lock_timeout = '"))
    expect(unbounded.map(([name]) => name)).toEqual([])
  })
})
