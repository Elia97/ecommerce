import { renderToFragment, renderToString } from '@test/container'
import { describe, expect, it } from 'vitest'

import { SITE } from '@/lib/site'

import { it as dictionary } from '@/i18n/admin/it'

import AdminLayout from './admin.astro'

const USER = { id: 'u1', email: 'ada@example.test', name: 'Ada', role: 'staff' as const }

const options = (path: string) => ({
  request: new Request(`https://example.com${path}`),
  props: { title: 'Prodotti', user: USER },
  slots: { default: '<p id="body">contenuto</p>' },
})

const render = (path: string) => renderToFragment(AdminLayout, options(path))

describe('il layout del pannello', () => {
  it('apre il documento con la classe del back-office e il contenuto nel main', async () => {
    const html = await renderToString(AdminLayout, options('/admin/prodotti'))
    const document = await render('/admin/prodotti')

    expect(html).toMatch(/<html[^>]*class="[^"]*\bback-office\b/)
    expect(document.querySelector('main#main-content #body')).not.toBeNull()
    expect(document.querySelector('a[href="#main-content"]')).not.toBeNull()
  })

  it('nomina il sito e il back-office nella barra laterale', async () => {
    const header = (await render('/admin/prodotti')).querySelector('header')

    expect(header?.textContent).toContain(SITE.name)
    expect(header?.textContent).toContain(dictionary['admin.title'])
  })

  it('segna la sezione corrente, anche da una pagina più interna', async () => {
    const nav = (await render('/admin/prodotti/p1')).querySelector(`nav[aria-label="${dictionary['admin.navLabel']}"]`)
    const links = [...(nav?.querySelectorAll('a') ?? [])]

    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/admin/prodotti',
      '/admin/categorie',
      '/admin/listini',
      '/admin/ordini',
      '/admin/corrieri',
    ])
    expect(links.map((link) => link.getAttribute('aria-current'))).toEqual(['true', null, null, null, null])
    expect(links.map((link) => link.textContent?.trim())).toEqual([
      dictionary['admin.products.title'],
      dictionary['admin.categories.title'],
      dictionary['admin.priceLists.title'],
      dictionary['admin.orders.title'],
      dictionary['admin.carriers.title'],
    ])
    expect(links.every((link) => link.querySelector('svg')?.getAttribute('aria-hidden') === 'true')).toBe(true)
  })

  it('mostra chi è entrato e l’uscita, con il messaggio d’errore pronto per account-behavior', async () => {
    const signedIn = (await render('/admin/listini')).querySelector('[data-signed-in]')

    expect(signedIn?.getAttribute('data-msg-error')).toBe(dictionary['admin.signOutError'])
    expect(signedIn?.textContent).toContain('Ada')
    expect(signedIn?.textContent).toContain('ada@example.test')
    expect(signedIn?.querySelector('button[data-sign-out]')?.textContent?.trim()).toBe(dictionary['admin.signOut'])
    expect(signedIn?.querySelector('[data-feedback]')?.getAttribute('role')).toBe('alert')
  })
})
