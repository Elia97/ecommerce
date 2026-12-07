import { renderToFragment } from '@test/container'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { it as dictionary } from '@/i18n/admin/it'

import Carriers from '@/pages/admin/corrieri.astro'

const { listCarriers } = vi.hoisted(() => ({ listCarriers: vi.fn() }))

vi.mock('@/lib/auth/guard', () => ({
  requireRole: () =>
    Promise.resolve({ ok: true, user: { id: 'u1', email: 'a@example.test', name: 'Ada', role: 'staff' } }),
}))
vi.mock('@/lib/db/client', () => ({ getDb: () => ({}) }))
vi.mock('@/lib/db/carriers', () => ({ listCarriers }))

const render = (query = '') =>
  renderToFragment(Carriers, { request: new Request(`https://example.com/admin/corrieri${query}`) })

beforeEach(() => {
  listCarriers.mockResolvedValue([
    { id: 'c1', code: 'brt', name: 'BRT', trackingUrl: 'https://brt.example/t?c={codice}' },
    { id: 'c2', code: 'sda', name: 'SDA', trackingUrl: null },
  ])
})

describe('la pagina dei corrieri', () => {
  it('rende un form di modifica per corriere e in coda quello del corriere nuovo', async () => {
    const document = await render()
    const saved = [...document.querySelectorAll('form[data-carrier-save-form]')]

    expect(saved.map((form) => form.getAttribute('data-carrier-id'))).toEqual(['c1', 'c2'])
    expect(saved[0]?.querySelector('[data-carrier-field="trackingUrl"]')?.getAttribute('value')).toBe(
      'https://brt.example/t?c={codice}',
    )
    expect(document.querySelectorAll('form[data-carrier-add-form]')).toHaveLength(1)
    expect(document.querySelector('h1')?.textContent?.trim()).toBe(dictionary['admin.carriers.title'])
    expect(document.body.textContent).toContain(dictionary['admin.carriers.intro'])
  })

  it('senza corrieri lo dice, e offre comunque il form del nuovo', async () => {
    listCarriers.mockResolvedValue([])

    const document = await render()

    expect(document.body.textContent).toContain(dictionary['admin.carriers.empty'])
    expect(document.querySelector('form[data-carrier-add-form]')).not.toBeNull()
  })

  it.each([
    ['salvato', 'admin.saved'],
    ['conflitto', 'admin.carriers.conflict'],
  ] as const)('con ?%s mostra il suo avviso', async (notice, key) => {
    const document = await render(`?${notice}=1`)

    expect(document.body.textContent).toContain(dictionary[key])
  })

  it('segna la sezione dei corrieri nella navigazione', async () => {
    const document = await render()

    expect(document.querySelector('nav [aria-current="page"]')?.getAttribute('href')).toBe('/admin/corrieri')
  })
})
