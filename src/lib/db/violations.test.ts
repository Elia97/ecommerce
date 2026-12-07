import { migrations } from '@test/helpers/drizzle-tables'
import { postgresError } from '@test/helpers/fake-rows'
import { describe, expect, it } from 'vitest'

import { CONSTRAINT, outcomeOf } from '@/lib/db/violations'

const OUTCOMES = { [CONSTRAINT.productCode]: 'code-taken', [CONSTRAINT.listOfPrice]: 'not-found' } as const

describe('CONSTRAINT', () => {
  it.each(Object.values(CONSTRAINT))('names %s as the migrations create it', (name) => {
    const created = migrations().some(([, text]) => text.includes(`CONSTRAINT "${name}"`))

    expect(created).toBe(true)
  })
})

describe('outcomeOf', () => {
  it('reads a unique violation thrown bare, as db.batch throws it', () => {
    expect(outcomeOf(postgresError('23505', CONSTRAINT.productCode), OUTCOMES)).toBe('code-taken')
  })

  it('reads a foreign key violation wrapped in the cause, as db.execute throws it', () => {
    const wrapped = new Error('Failed query', { cause: postgresError('23503', CONSTRAINT.listOfPrice) })

    expect(outcomeOf(wrapped, OUTCOMES)).toBe('not-found')
  })

  it.each([
    ['a constraint the writer does not expect', postgresError('23505', CONSTRAINT.sku)],
    ['another Postgres error on a known constraint', postgresError('23514', CONSTRAINT.productCode)],
    ['a violation that does not name its constraint', Object.assign(new Error('duplicate'), { code: '23505' })],
    ['an error without a code', new Error('fetch failed')],
    ['a value that is not an error', 'boom'],
  ])('throws back %s', (_, error) => {
    expect(() => outcomeOf(error, OUTCOMES)).toThrow()
  })
})
