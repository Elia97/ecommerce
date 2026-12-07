import { rowsHarness } from '@test/helpers/fake-rows'
import { describe, expect, it } from 'vitest'

import {
  createPriceList,
  listPriceLists,
  listPriceListUsage,
  removePriceList,
  setDefaultPriceList,
  updatePriceList,
} from '@/lib/db/price-lists'

const LIST = '00000000-0000-4000-8000-0000000000aa'
const OTHER = '00000000-0000-4000-8000-0000000000bb'
const FIELDS = { code: 'rivenditori', currency: 'CHF' }
const LOCK = 'lock table "price_list" in share row exclusive mode'

describe('listPriceLists', () => {
  it('puts the default list first', async () => {
    const { db, calls } = rowsHarness(() => [{ id: LIST, code: 'pubblico', currency: 'EUR', is_default: true }])

    expect(await listPriceLists(db)).toEqual([{ id: LIST, code: 'pubblico', currency: 'EUR', isDefault: true }])
    expect(calls[0]?.text).toContain('order by "price_list"."is_default" desc, "price_list"."code"')
  })
})

describe('listPriceListUsage', () => {
  it('counts the prices and the assigned customers of every list', async () => {
    const { db } = rowsHarness(() => [{ id: LIST, prices: 7, assignments: 0 }])

    expect(await listPriceListUsage(db)).toEqual([{ id: LIST, prices: 7, assignments: 0 }])
  })
})

describe('createPriceList', () => {
  it('takes the lock inside the same transaction as the write', async () => {
    const { db, calls, client } = rowsHarness(() => [])

    await createPriceList(db, FIELDS)

    expect(client.transaction.mock.calls[0]?.[0]).toHaveLength(2)
    expect(calls[0]?.text).toBe(LOCK)
    expect(calls[1]?.params).toEqual(['rivenditori', 'CHF'])
  })

  it('makes the new list the default only when no list is one already', async () => {
    const { db, calls } = rowsHarness(() => [])

    await createPriceList(db, FIELDS)

    expect(calls[1]?.text).toContain(
      'values ($1, $2, not exists (select 1 from "price_list" where "price_list"."is_default"))',
    )
  })

  it('answers whether the code was free', async () => {
    expect(await createPriceList(rowsHarness(() => [{ id: LIST }]).db, FIELDS)).toBe('applied')
    expect(await createPriceList(rowsHarness(() => []).db, FIELDS)).toBe('code-taken')
  })
})

describe('updatePriceList', () => {
  it('changes the currency only of a list without prices, whose amounts would change meaning', async () => {
    const { db, calls } = rowsHarness(() => [])

    await updatePriceList(db, LIST, FIELDS)

    expect(calls[1]?.text).toContain(
      '("price_list"."currency" = $6 or not exists (select 1 from "price" where "price"."price_list_id" = $7))',
    )
  })

  it('tells a taken code from a refused currency', async () => {
    const answer = (updated: boolean, clash: boolean) => (text: string) => {
      if (text.trimStart().startsWith('update')) return updated ? [{ id: LIST }] : []
      if (text.trimStart().startsWith('select')) return clash ? [{ id: OTHER }] : []
      return []
    }

    expect(await updatePriceList(rowsHarness(answer(true, false)).db, LIST, FIELDS)).toBe('applied')
    expect(await updatePriceList(rowsHarness(answer(false, true)).db, LIST, FIELDS)).toBe('code-taken')
    expect(await updatePriceList(rowsHarness(answer(false, false)).db, LIST, FIELDS)).toBe('refused')
  })
})

describe('setDefaultPriceList', () => {
  it('clears the old default before setting the new one, in two statements after the lock', async () => {
    const { db, calls } = rowsHarness(() => [])

    await setDefaultPriceList(db, LIST)

    expect(calls.map((call) => call.text.trim().split(/\s+/).slice(0, 4).join(' '))).toEqual([
      'lock table "price_list" in',
      'update "price_list" set is_default',
      'update "price_list" set is_default',
    ])
    expect(calls[1]?.text).toContain('set is_default = false')
    expect(calls[2]?.text).toContain('set is_default = true')
  })

  it('answers whether the list exists', async () => {
    const found = (text: string) => (text.includes('= true') ? [{ id: LIST }] : [])

    expect(await setDefaultPriceList(rowsHarness(found).db, LIST)).toBe(true)
    expect(await setDefaultPriceList(rowsHarness(() => []).db, LIST)).toBe(false)
  })
})

describe('removePriceList', () => {
  it('keeps a list with prices or customers, and the default while another list exists', async () => {
    const { db, calls } = rowsHarness(() => [])

    expect(await removePriceList(db, LIST)).toBe(false)
    expect(calls[1]?.text).toContain('not exists (select 1 from "price" where "price"."price_list_id" = $2)')
    expect(calls[1]?.text).toContain(
      'not exists (select 1 from "user_price_list" where "user_price_list"."price_list_id" = $3)',
    )
    expect(calls[1]?.text).toContain('(not "price_list"."is_default" or not exists')
  })

  it('answers true when the row went', async () => {
    expect(
      await removePriceList(
        rowsHarness((text) => (text.trimStart().startsWith('delete') ? [{ id: LIST }] : [])).db,
        LIST,
      ),
    ).toBe(true)
  })
})
