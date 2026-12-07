// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bindAccount } from '@/components/account/account-behavior'

import { HONEYPOT_FIELD } from '@/lib/forms/honeypot'

const MESSAGES = `data-msg-invalid="invalid" data-msg-unverified="unverified" data-msg-too-many="too-many"
  data-msg-error="error" data-msg-sent="sent" data-msg-done="done" data-msg-expired="expired"`

const SIGN_IN = `<form data-sign-in data-landing="/contatti" ${MESSAGES}>
  <input name="email" value="ada@example.test" /><input name="password" value="segreta-123" />
  <p data-feedback></p></form>`

const SIGN_UP = `<form data-sign-up data-landing="/contatti" ${MESSAGES}>
  <input name="${HONEYPOT_FIELD}" value="" /><input name="name" />
  <input name="email" value="ada@example.test" /><input name="password" value="segreta-123" />
  <p data-feedback></p></form>`

const REQUEST_RESET = `<form data-request-reset data-redirect="/reimposta-password" ${MESSAGES}>
  <input name="email" value="ada@example.test" /><p data-feedback></p></form>`

const RESET = `<form data-reset-password data-token="abc" ${MESSAGES}>
  <input name="password" value="nuova-password-1" /><p data-feedback></p></form>`

const SIGNED_IN = `<div data-signed-in ${MESSAGES}><button type="button" data-sign-out>Esci</button>
  <p data-feedback></p></div>`

const fetchMock = vi.fn<typeof fetch>()
const assign = vi.fn()
const reload = vi.fn()

function json(status: number, body: unknown = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

function mount(html: string): void {
  document.body.innerHTML = html
  bindAccount()
}

const feedback = () => document.querySelector('[data-feedback]')?.textContent
const sentBody = () => JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as Record<string, unknown>

async function submit(): Promise<void> {
  document.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await vi.waitFor(() => {
    expect(fetchMock).toHaveBeenCalled()
  })
  await new Promise((resolve) => setTimeout(resolve))
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('location', { assign, reload })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe("l'accesso", () => {
  it('torna alla pagina di partenza, e la passa anche al link di verifica', async () => {
    mount(SIGN_IN)
    fetchMock.mockResolvedValue(json(200, { user: {} }))

    await submit()

    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/auth/sign-in/email')
    expect(sentBody()).toEqual({ email: 'ada@example.test', password: 'segreta-123', callbackURL: '/contatti' })
    expect(assign).toHaveBeenCalledWith('/contatti')
  })

  it.each([
    [401, { code: 'INVALID_EMAIL_OR_PASSWORD' }, 'invalid'],
    [403, { code: 'EMAIL_NOT_VERIFIED' }, 'unverified'],
    [429, {}, 'too-many'],
    [500, {}, 'error'],
  ])('a una risposta %i dice il suo messaggio, e resta sulla pagina', async (status, body, message) => {
    mount(SIGN_IN)
    fetchMock.mockResolvedValue(json(status, body))

    await submit()

    expect(feedback()).toBe(message)
    expect(assign).not.toHaveBeenCalled()
  })

  it('a una risposta senza JSON dice l’errore generico', async () => {
    mount(SIGN_IN)
    fetchMock.mockResolvedValue(new Response('<html>', { status: 502 }))

    await submit()

    expect(feedback()).toBe('error')
  })
})

describe("l'iscrizione", () => {
  it('manda l’esca per i bot e la pagina di partenza, poi svuota il form e dice di controllare la posta', async () => {
    mount(SIGN_UP)
    const name = document.querySelector<HTMLInputElement>('[name="name"]')
    if (name) name.value = 'Ada'
    fetchMock.mockResolvedValue(json(200, { token: null }))

    await submit()

    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/auth/sign-up/email')
    expect(sentBody()).toEqual({
      name: 'Ada',
      email: 'ada@example.test',
      password: 'segreta-123',
      callbackURL: '/contatti',
      [HONEYPOT_FIELD]: '',
    })
    expect(feedback()).toBe('sent')
    expect(name?.value).toBe('')
  })

  it('a un rifiuto dice il suo messaggio', async () => {
    mount(SIGN_UP)
    fetchMock.mockResolvedValue(json(429))

    await submit()

    expect(feedback()).toBe('too-many')
  })
})

describe('la richiesta del link di reimpostazione', () => {
  it.each([
    [200, 'sent'],
    [400, 'sent'],
    [429, 'too-many'],
  ])('a una risposta %i dice %s, senza rivelare se l’indirizzo esiste', async (status, message) => {
    mount(REQUEST_RESET)
    fetchMock.mockResolvedValue(json(status))

    await submit()

    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/auth/request-password-reset')
    expect(sentBody()).toEqual({ email: 'ada@example.test', redirectTo: '/reimposta-password' })
    expect(feedback()).toBe(message)
  })
})

describe('la password nuova', () => {
  it('manda il token con la password, e dice che è fatta', async () => {
    mount(RESET)
    fetchMock.mockResolvedValue(json(200, { status: true }))

    await submit()

    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/auth/reset-password')
    expect(sentBody()).toEqual({ newPassword: 'nuova-password-1', token: 'abc' })
    expect(feedback()).toBe('done')
  })

  it('con un token scaduto dice di chiederne un altro', async () => {
    mount(RESET)
    fetchMock.mockResolvedValue(json(400, { code: 'INVALID_TOKEN' }))

    await submit()

    expect(feedback()).toBe('expired')
  })
})

describe("l'uscita", () => {
  it('ricarica la pagina, che torna ai form', async () => {
    mount(SIGNED_IN)
    fetchMock.mockResolvedValue(json(200, { success: true }))

    document.querySelector<HTMLButtonElement>('[data-sign-out]')?.click()
    await vi.waitFor(() => {
      expect(reload).toHaveBeenCalled()
    })
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/auth/sign-out')
  })

  it('se non riesce lo dice, e resta dentro', async () => {
    mount(SIGNED_IN)
    fetchMock.mockResolvedValue(json(500))

    document.querySelector<HTMLButtonElement>('[data-sign-out]')?.click()
    await vi.waitFor(() => {
      expect(feedback()).toBe('error')
    })
    expect(reload).not.toHaveBeenCalled()
  })
})
