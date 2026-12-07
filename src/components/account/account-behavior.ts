import { HONEYPOT_FIELD } from '@/lib/forms/honeypot'

type Message = 'msgInvalid' | 'msgUnverified' | 'msgTooMany' | 'msgError' | 'msgSent' | 'msgDone' | 'msgExpired'

function postJson(path: string, body: Record<string, unknown>): Promise<Response> {
  return fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

async function errorCode(res: Response): Promise<unknown> {
  try {
    const body: unknown = await res.json()
    return typeof body === 'object' && body !== null ? (body as { code?: unknown }).code : undefined
  } catch {
    return undefined
  }
}

function say(scope: HTMLElement, message: Message | null): void {
  const feedback = scope.querySelector<HTMLElement>('[data-feedback]')
  if (feedback) feedback.textContent = message ? (scope.dataset[message] ?? '') : ''
}

async function failure(res: Response): Promise<Message> {
  if (res.status === 429) return 'msgTooMany'
  if (res.status === 401) return 'msgInvalid'
  return (await errorCode(res)) === 'EMAIL_NOT_VERIFIED' ? 'msgUnverified' : 'msgError'
}

function field(data: FormData, name: string): string {
  const value = data.get(name)
  return typeof value === 'string' ? value : ''
}

async function signIn(form: HTMLFormElement): Promise<void> {
  const data = new FormData(form)
  const landing = form.dataset.landing ?? '/'
  const res = await postJson('/api/auth/sign-in/email', {
    email: field(data, 'email'),
    password: field(data, 'password'),
    callbackURL: landing,
  })
  if (!res.ok) {
    say(form, await failure(res))
    return
  }
  window.location.assign(landing)
}

async function signUp(form: HTMLFormElement): Promise<void> {
  const data = new FormData(form)
  const res = await postJson('/api/auth/sign-up/email', {
    name: field(data, 'name'),
    email: field(data, 'email'),
    password: field(data, 'password'),
    callbackURL: form.dataset.landing ?? '/',
    [HONEYPOT_FIELD]: field(data, HONEYPOT_FIELD),
  })
  if (!res.ok) {
    say(form, await failure(res))
    return
  }
  form.reset()
  say(form, 'msgSent')
}

async function signOut(button: HTMLButtonElement): Promise<void> {
  // Senza un corpo JSON Better Auth risponde 415, anche se quello di /sign-out è facoltativo.
  const res = await postJson('/api/auth/sign-out', {})
  if (res.ok) {
    window.location.reload()
    return
  }
  const scope = button.closest<HTMLElement>('[data-signed-in]')
  if (scope) say(scope, 'msgError')
}

async function requestReset(form: HTMLFormElement): Promise<void> {
  const res = await postJson('/api/auth/request-password-reset', {
    email: field(new FormData(form), 'email'),
    redirectTo: form.dataset.redirect,
  })
  // Un messaggio diverso quando l'indirizzo non esiste direbbe a chiunque quali email sono registrate.
  say(form, res.status === 429 ? 'msgTooMany' : 'msgSent')
}

async function resetPassword(form: HTMLFormElement): Promise<void> {
  const res = await postJson('/api/auth/reset-password', {
    newPassword: field(new FormData(form), 'password'),
    token: form.dataset.token,
  })
  if (res.ok) form.reset()
  say(form, res.ok ? 'msgDone' : 'msgExpired')
}

const FORMS: ReadonlyArray<[string, (form: HTMLFormElement) => Promise<void>]> = [
  ['[data-sign-in]', signIn],
  ['[data-sign-up]', signUp],
  ['[data-request-reset]', requestReset],
  ['[data-reset-password]', resetPassword],
]

export function bindAccount(root: ParentNode = document): void {
  for (const [selector, handle] of FORMS) {
    for (const form of root.querySelectorAll<HTMLFormElement>(selector)) {
      form.addEventListener('submit', (event) => {
        event.preventDefault()
        say(form, null)
        void handle(form)
      })
    }
  }
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-sign-out]')) {
    button.addEventListener('click', () => void signOut(button))
  }
}
