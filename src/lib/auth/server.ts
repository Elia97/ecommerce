import { CONTACT_FROM_EMAIL, CONTACT_FROM_NAME, getSecret } from 'astro:env/server'
import process from 'node:process'
import { waitUntil } from '@vercel/functions'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'

import { renderEmailVerification, renderPasswordReset } from '@/lib/auth/account-email'
import { MIN_PASSWORD_LENGTH } from '@/lib/auth/paths'
import { DEFAULT_ROLE } from '@/lib/auth/roles'
import { getDb } from '@/lib/db/client'
import { authSchema } from '@/lib/db/schema/auth'
import { SITE } from '@/lib/site'
import { sendTransactionalEmail } from '@/lib/vendor/brevo'

const VERIFY_TOKEN_TTL_SECONDS = 60 * 60

const RESET_TOKEN_TTL_SECONDS = 60 * 60

// La soglia sotto la quale Better Auth avvisa, senza fermarsi.
const MIN_SECRET_LENGTH = 32

export function authSecret(): string | undefined {
  const secret = getSecret('BETTER_AUTH_SECRET')
  // [HARD] Una variabile Sensitive di Vercel arriva al deploy di release come `[SENSITIVE]`, e Better
  // Auth firmerebbe le sessioni con quella stringa, nota a chiunque.
  if (import.meta.env.PROD && (secret?.length ?? 0) < MIN_SECRET_LENGTH) {
    throw new Error(
      `BETTER_AUTH_SECRET shorter than ${String(MIN_SECRET_LENGTH)} characters — refusing to sign sessions`,
    )
  }
  return secret
}

// Better Auth risponde 403 a ogni `Origin` diversa da `baseURL`, cioè `SITE_URL`.
export function trustedOrigins(request?: Request): string[] {
  // Un deploy risponde su più host: `VERCEL_URL` è quello univoco, `VERCEL_BRANCH_URL` l'alias del
  // ramo, ed è quest'ultimo il link che si apre da una PR.
  const hosts = [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]
  const origins = hosts.filter((host) => Boolean(host)).map((host) => `https://${host}`)
  // Costruendo il contesto Better Auth chiama questa funzione senza richiesta.
  if (import.meta.env.DEV && request) origins.push(new URL(request.url).origin)
  return origins
}

interface LinkEmail {
  user: { email: string; name: string }
  url: string
}

async function sendAccountEmail(
  { email, name }: LinkEmail['user'],
  tag: string,
  { subject, html }: { subject: string; html: string },
) {
  const sent = await sendTransactionalEmail({
    to: [{ email, name }],
    sender: { email: CONTACT_FROM_EMAIL, name: CONTACT_FROM_NAME },
    tags: [tag],
    subject,
    htmlContent: html,
  })
  if (!sent.ok) console.error(`[auth] ${tag} email failed:`, sent.error)
}

export async function sendVerificationEmail({ user, url }: LinkEmail) {
  await sendAccountEmail(user, 'email-verification', renderEmailVerification(url, VERIFY_TOKEN_TTL_SECONDS / 60))
}

export async function sendPasswordResetEmail({ user, url }: LinkEmail) {
  await sendAccountEmail(user, 'password-reset', renderPasswordReset(url, RESET_TOKEN_TTL_SECONDS / 60))
}

function create() {
  return betterAuth({
    secret: authSecret(),
    baseURL: SITE.url,
    trustedOrigins,
    database: drizzleAdapter(getDb(), { provider: 'pg', schema: authSchema }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      resetPasswordTokenExpiresIn: RESET_TOKEN_TTL_SECONDS,
      sendResetPassword: sendPasswordResetEmail,
      // Better Auth di default lascia aperte le sessioni esistenti dopo una reimpostazione.
      revokeSessionsOnPasswordReset: true,
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      expiresIn: VERIFY_TOKEN_TTL_SECONDS,
      sendVerificationEmail,
    },
    user: {
      additionalFields: {
        // [HARD] Senza `input: false` Better Auth prende `role` dal payload in ingresso, e niente lo segnala.
        role: { type: 'string', input: false, defaultValue: DEFAULT_ROLE },
      },
    },
    advanced: {
      // Lasciata al default, Better Auth guarda `baseURL`: essendo https marcherebbe i cookie
      // `__Secure-` anche in sviluppo, dove il server è http e quindi non tornano indietro.
      useSecureCookies: import.meta.env.PROD,
      defaultCookieAttributes: { httpOnly: true, sameSite: 'lax' },
      // [HARD] Senza, Better Auth risponde dopo l'invio delle mail, e il tempo dice quali email sono registrate.
      backgroundTasks: { handler: waitUntil },
    },
  })
}

type Auth = ReturnType<typeof create>

let auth: Auth | undefined

export function getAuth(): Auth {
  if (!auth) auth = create()
  return auth
}
