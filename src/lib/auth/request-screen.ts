import { HONEYPOT_FIELD } from '@/lib/forms/honeypot'
import { rateLimit } from '@/lib/forms/rate-limit'

// Le risposte di successo di Better Auth su questi percorsi.
const DROPPED_RESPONSES: Readonly<Record<string, unknown>> = {
  '/api/auth/sign-up/email': { token: null },
  '/api/auth/send-verification-email': { status: true },
  '/api/auth/request-password-reset': {
    status: true,
    message: 'If this email exists in our system, check your email for the reset link',
  },
}

async function jsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.clone().json()
    return typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : null
  } catch {
    return null
  }
}

function honeypotFilled(body: Record<string, unknown> | null): boolean {
  const value = body?.[HONEYPOT_FIELD]
  return typeof value === 'string' && value.trim().length > 0
}

export async function screenAuthRequest(request: Request, clientAddress: string): Promise<Response | null> {
  if (request.method !== 'POST') return null
  const path = new URL(request.url).pathname
  const dropped = DROPPED_RESPONSES[path]
  if (dropped === undefined) return null
  if (honeypotFilled(await jsonBody(request))) {
    console.warn(`[auth] honeypot filled on ${path} — request dropped`)
    return Response.json(dropped)
  }
  if (rateLimit(`auth:${path}:${clientAddress}`)) return null
  return Response.json({ code: 'TOO_MANY_REQUESTS', message: 'Too many requests' }, { status: 429 })
}
