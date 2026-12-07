export const ROLES = ['staff', 'customer'] as const

export type Role = (typeof ROLES)[number]

export const DEFAULT_ROLE: Role = 'customer'

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && ROLES.includes(value as Role)
}
