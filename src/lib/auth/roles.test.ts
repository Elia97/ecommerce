import { describe, expect, it } from 'vitest'

import { DEFAULT_ROLE, isRole, ROLES } from '@/lib/auth/roles'

describe('roles', () => {
  it('give a sign-up the customer role', () => {
    expect(DEFAULT_ROLE).toBe('customer')
  })

  it.each(ROLES)('recognise %s', (role) => {
    expect(isRole(role)).toBe(true)
  })

  it.each(['root', 'Staff', '', null, undefined, 1])('refuse %j', (value) => {
    expect(isRole(value)).toBe(false)
  })
})
