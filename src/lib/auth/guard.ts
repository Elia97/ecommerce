import { ActionError } from 'astro:actions'

import { SIGN_IN_PATH } from '@/lib/auth/paths'
import { isRole, type Role } from '@/lib/auth/roles'
import { getAuth } from '@/lib/auth/server'

import { account } from '@/i18n/account'
import { useTranslations } from '@/i18n/translate'

export interface SessionUser {
  id: string
  email: string
  name: string
  role: Role
}

type Guarded = { ok: true; user: SessionUser } | { ok: false; response: Response }

export async function currentUser(request: Request): Promise<SessionUser | null> {
  const session = await getAuth().api.getSession({ headers: request.headers })
  if (!session) return null
  const { id, email, name, role } = session.user
  if (!isRole(role)) return null
  return { id, email, name, role }
}

export async function requireRole(request: Request, allowed: readonly Role[]): Promise<Guarded> {
  const user = await currentUser(request)
  if (!user) {
    const target = new URL(SIGN_IN_PATH, request.url)
    target.searchParams.set('next', new URL(request.url).pathname)
    return { ok: false, response: new Response(null, { status: 302, headers: { Location: target.toString() } }) }
  }
  if (!allowed.includes(user.role)) return { ok: false, response: new Response('Forbidden', { status: 403 }) }
  return { ok: true, user }
}

export async function assertRole(request: Request, allowed: readonly Role[], locale?: string): Promise<SessionUser> {
  const user = await currentUser(request)
  const t = useTranslations(locale, account)
  if (!user) throw new ActionError({ code: 'UNAUTHORIZED', message: t('account.sessionExpired') })
  if (!allowed.includes(user.role)) throw new ActionError({ code: 'FORBIDDEN', message: t('account.forbidden') })
  return user
}
