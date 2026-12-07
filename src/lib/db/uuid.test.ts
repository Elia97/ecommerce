import { describe, expect, it } from 'vitest'

import { isUuid } from '@/lib/db/uuid'

describe('isUuid', () => {
  it('accepts a UUID in either case', () => {
    expect(isUuid('00000000-0000-4000-8000-0000000000AA')).toBe(true)
  })

  it.each(['', 'cinture', '00000000-0000-4000-8000-0000000000a', '00000000-0000-4000-8000-0000000000aa '])(
    'refuses %j before it reaches a uuid column, where Postgres would throw',
    (value) => {
      expect(isUuid(value)).toBe(false)
    },
  )
})
