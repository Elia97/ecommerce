import { lastCall, rowsHarness } from '@test/helpers/fake-rows'
import { describe, expect, it } from 'vitest'

import { priceFor, resolvePriceList } from '@/lib/db/pricing'

const LIST = { id: '00000000-0000-4000-8000-0000000000aa', code: 'pubblico', currency: 'EUR' }
const VARIANT = '00000000-0000-4000-8000-000000000001'

describe('resolvePriceList', () => {
  it("prefers the customer's own list to the default", async () => {
    const { db, calls } = rowsHarness(() => [LIST])

    expect(await resolvePriceList(db, 'user-1')).toEqual(LIST)
    expect(lastCall(calls).text).toContain('where "user_price_list"."user_id" is not null or "price_list"."is_default"')
    expect(lastCall(calls).text).toContain('order by ("user_price_list"."user_id" is null)')
    expect(lastCall(calls).params).toEqual(['user-1'])
  })

  it('answers null when there is no list at all', async () => {
    expect(await resolvePriceList(rowsHarness(() => []).db, null)).toBeNull()
  })
})

describe('priceFor', () => {
  it('reads the amount in the currency of the list', async () => {
    const { db, calls } = rowsHarness(() => [{ amount_cents: 4900 }])

    expect(await priceFor(db, LIST, VARIANT)).toEqual({ amountCents: 4900, currency: 'EUR' })
    expect(lastCall(calls).params).toEqual([LIST.id, VARIANT])
  })

  it('answers null for a variant the list does not price', async () => {
    expect(await priceFor(rowsHarness(() => []).db, LIST, VARIANT)).toBeNull()
  })
})
