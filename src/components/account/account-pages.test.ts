import { renderToFragment } from '@test/container'
import { describe, expect, it } from 'vitest'

import type { SessionUser } from '@/lib/auth/guard'
import { HONEYPOT_FIELD } from '@/lib/forms/honeypot'

import ResetPasswordPage from './reset-password-page.astro'
import SignInPage from './sign-in-page.astro'

const words = (text: string | null | undefined) => text?.replace(/\s+/g, ' ').trim()

function render(path: string, user: SessionUser | null = null) {
  return renderToFragment(SignInPage, { request: new Request(`https://example.com${path}`), props: { user } })
}

function renderReset(path: string) {
  return renderToFragment(ResetPasswordPage, { request: new Request(`https://example.com${path}`) })
}

const CUSTOMER: SessionUser = { id: 'u1', email: 'ada@example.test', name: 'Ada', role: 'customer' }

describe("la pagina dell'accesso", () => {
  it('mette accesso e iscrizione uno accanto all’altra, con un solo h1', async () => {
    const document = await render('/accedi')

    expect([...document.querySelectorAll('h1')].map((title) => words(title.textContent))).toEqual(['Accedi'])
    expect(words(document.querySelector('#sign-up-title')?.textContent)).toBe('Crea un account')
    expect(document.querySelector('form[data-sign-in] a')?.getAttribute('href')).toBe('/reimposta-password')
  })

  it('porta allo script la pagina di partenza quando è interna, altrimenti la home', async () => {
    const landing = async (path: string) =>
      (await render(path)).querySelector('form[data-sign-in]')?.getAttribute('data-landing')

    expect(await landing('/accedi?next=%2Fcontatti%3Fda%3Dcarrello')).toBe('/contatti?da=carrello')
    expect(await landing('/accedi?next=%2F%2Fevil.example')).toBe('/')
    expect(await landing('/accedi?next=https%3A%2F%2Fevil.example%2F')).toBe('/')
    expect(await landing('/accedi')).toBe('/')
  })

  it('dopo la conferma dell’email riporta alla stessa pagina di partenza', async () => {
    const form = (await render('/accedi?next=%2Fcontatti')).querySelector('form[data-sign-up]')

    expect(form?.getAttribute('data-landing')).toBe('/contatti')
  })

  it('chiede le credenziali con i valori di autocompletamento giusti', async () => {
    const document = await render('/accedi')
    const signIn = document.querySelector('form[data-sign-in]')
    const signUp = document.querySelector('form[data-sign-up]')

    expect(signIn?.querySelector('[name="email"]')?.getAttribute('autocomplete')).toBe('username')
    expect(signIn?.querySelector('[name="password"]')?.getAttribute('autocomplete')).toBe('current-password')
    expect(signUp?.querySelector('[name="name"]')?.getAttribute('autocomplete')).toBe('name')
    expect(signUp?.querySelector('[name="password"]')?.getAttribute('autocomplete')).toBe('new-password')
    expect(signUp?.querySelector('[name="password"]')?.getAttribute('minlength')).toBe('8')
    expect(signUp?.querySelector(`[name="${HONEYPOT_FIELD}"]`)).not.toBeNull()
  })

  it('ha un’etichetta per ogni campo, e gli id non si ripetono fra i due form', async () => {
    const document = await render('/accedi')
    const ids = [...document.querySelectorAll('form input:not([tabindex="-1"])')].map((input) => input.id)

    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(document.querySelector(`label[for="${id}"]`)).not.toBeNull()
  })

  it('porta allo script il messaggio per l’email non ancora confermata', async () => {
    const form = (await render('/accedi')).querySelector('form[data-sign-in]')

    expect(form?.getAttribute('data-msg-unverified')).toBe(
      'Non hai ancora confermato l’email: ti abbiamo rimandato il link.',
    )
  })
})

describe('la pagina dell’accesso con la sessione attiva', () => {
  it('dice con quale email si è dentro, al posto dei form, con «Esci»', async () => {
    const document = await render('/accedi', CUSTOMER)

    expect(document.querySelector('form')).toBeNull()
    expect(words(document.querySelector('[data-signed-in] p')?.textContent)).toBe('Sei dentro come ada@example.test.')
    expect(words(document.querySelector('[data-sign-out]')?.textContent)).toBe('Esci')
  })

  it('continua verso la pagina di partenza solo se è interna', async () => {
    const continueHref = async (path: string) =>
      (await render(path, CUSTOMER)).querySelector('[data-signed-in] a')?.getAttribute('href')

    expect(await continueHref('/accedi?next=%2Fcontatti')).toBe('/contatti')
    expect(await continueHref('/accedi?next=%2F%5Cevil.example')).toBe('/')
  })
})

describe('la pagina della reimpostazione', () => {
  it('senza token chiede l’email, e il link della mail torna su questa pagina', async () => {
    const document = await renderReset('/reimposta-password')
    const form = document.querySelector('form[data-request-reset]')

    expect(words(document.querySelector('h1')?.textContent)).toBe('Reimposta la password')
    expect(form?.getAttribute('data-redirect')).toBe('/reimposta-password')
    expect(form?.querySelector('[name="email"]')?.getAttribute('autocomplete')).toBe('username')
    expect(document.querySelector('a[href="/accedi"]')).not.toBeNull()
  })

  it('con il token chiede la password nuova, e porta il token allo script', async () => {
    const document = await renderReset('/reimposta-password?token=abc')
    const form = document.querySelector('form[data-reset-password]')

    expect(words(document.querySelector('h1')?.textContent)).toBe('Scegli una password nuova')
    expect(form?.getAttribute('data-token')).toBe('abc')
    expect(form?.querySelector('[name="password"]')?.getAttribute('minlength')).toBe('8')
    expect(form?.querySelector('[name="password"]')?.getAttribute('autocomplete')).toBe('new-password')
  })
})
