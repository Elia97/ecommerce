// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { bindAccount } from '@/components/account/account-behavior'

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

const sentBody = () => JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as Record<string, unknown>
const settle = () => new Promise((resolve) => setTimeout(resolve))

async function submit(): Promise<void> {
  document.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await vi.waitFor(() => {
    expect(fetchMock).toHaveBeenCalled()
  })
  await settle()
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('location', { assign, reload })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('i form senza tutto il markup che la pagina porta', () => {
  it('senza la pagina di partenza torna alla home, e un campo mancante parte vuoto', async () => {
    mount('<form data-sign-in><input name="email" value="ada@example.test" /></form>')
    fetchMock.mockResolvedValue(json(200))

    await submit()

    expect(sentBody()).toEqual({ email: 'ada@example.test', password: '', callbackURL: '/' })
    expect(assign).toHaveBeenCalledWith('/')
  })

  it("l'iscrizione senza la pagina di partenza fa tornare la verifica alla home", async () => {
    mount('<form data-sign-up><input name="email" value="ada@example.test" /></form>')
    fetchMock.mockResolvedValue(json(200))

    await submit()

    expect(sentBody()).toMatchObject({ callbackURL: '/' })
  })

  it('senza il posto del messaggio non si rompe, e senza il testo lascia il posto vuoto', async () => {
    mount('<form data-sign-in data-msg-invalid="invalid"></form>')
    fetchMock.mockResolvedValue(json(401))
    await submit()

    mount('<form data-sign-in><p data-feedback>prima</p></form>')
    fetchMock.mockClear()
    fetchMock.mockResolvedValue(json(401))
    await submit()

    expect(document.querySelector('[data-feedback]')?.textContent).toBe('')
  })

  it('a un corpo JSON che non è un oggetto dice l’errore generico', async () => {
    mount('<form data-sign-in data-msg-error="error"><p data-feedback></p></form>')
    fetchMock.mockResolvedValue(json(500, null))

    await submit()

    expect(document.querySelector('[data-feedback]')?.textContent).toBe('error')
  })

  it('un «Esci» fuori dal suo riquadro non si rompe quando l’uscita fallisce', async () => {
    mount('<button type="button" data-sign-out>Esci</button>')
    fetchMock.mockResolvedValue(json(500))

    document.querySelector<HTMLButtonElement>('[data-sign-out]')?.click()
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalled()
    })
    await settle()

    expect(reload).not.toHaveBeenCalled()
  })
})
