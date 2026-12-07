import { rowsHarness } from '@test/helpers/fake-rows'
import { describe, expect, it } from 'vitest'

import { ensureColors, ensureSizes } from '@/lib/db/palette'

const M = { id: '00000000-0000-4000-8000-0000000000aa', code: 'm' }
const L = { id: '00000000-0000-4000-8000-0000000000bb', code: 'l' }

describe('ensureSizes', () => {
  it('creates the missing codes and answers every one, in the order asked', async () => {
    const { db, calls, client } = rowsHarness((text) => (text.startsWith('select') ? [M, L] : []))

    expect(await ensureSizes(db, ['l', 'm'])).toEqual([L, M])
    expect(client.transaction).toHaveBeenCalledOnce()
    expect(calls[0]?.text).toBe('insert into "size" (code) values ($1), ($2) on conflict (code) do nothing')
  })

  it('sends nothing for an empty list', async () => {
    const { db, calls } = rowsHarness(() => [])

    expect(await ensureSizes(db, [])).toEqual([])
    expect(calls).toHaveLength(0)
  })
})

describe('ensureColors', () => {
  it('works on the colour table, and leaves out a code that did not come back', async () => {
    const { db, calls } = rowsHarness((text) => (text.startsWith('select') ? [M] : []))

    expect(await ensureColors(db, ['m', 'x'])).toEqual([M])
    expect(calls[0]?.text).toContain('insert into "color"')
  })
})
