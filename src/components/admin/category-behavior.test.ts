// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  buildCategoryPayload,
  buildNewCategoryPayload,
  createCategoryFormBinding,
  createNewCategoryFormBinding,
} from '@/components/admin/category-behavior'

vi.mock('astro:config/client', () => import('@test/helpers/second-locale').then((m) => m.twoLocaleConfig))

const block = (locale: string, name: string) => `<fieldset data-locale-block data-locale="${locale}">
  <input data-locale-field="name" value="${name}" />
  <textarea data-locale-field="description">Testo ${locale}</textarea>
  <input data-locale-field="slug" value="" />
</fieldset>`

function renderCategory(): HTMLFormElement {
  document.body.innerHTML = `<form data-category-form data-category-id="c1">
    ${block('it', 'Cinture')}${block('en', '')}${block('fr', 'Ceintures')}
    <button type="submit">Salva</button>
  </form>`
  return document.querySelector('form') as HTMLFormElement
}

function renderNew(position: string): HTMLFormElement {
  document.body.innerHTML = `<form data-new-category-form>
    <input data-category-field="code" value=" belts " />
    <input data-category-field="position" value="${position}" />
    <button type="submit">Crea</button>
  </form>`
  return document.querySelector('form') as HTMLFormElement
}

const assign = vi.fn<(url: string | URL) => void>()

beforeEach(() => {
  assign.mockReset()
  vi.spyOn(window.location, 'assign').mockImplementation(assign)
})

afterEach(() => {
  vi.restoreAllMocks()
  document.dispatchEvent(new Event('astro:before-swap'))
  document.body.innerHTML = ''
})

describe('il form di una categoria', () => {
  it('manda una traduzione per ogni lingua instradata con il nome', () => {
    expect(buildCategoryPayload(renderCategory())).toEqual({
      id: 'c1',
      translations: [{ locale: 'it', name: 'Cinture', description: 'Testo it', slug: '' }],
    })
  })

  it('dopo il salvataggio torna all’elenco delle categorie', async () => {
    const form = renderCategory()
    createCategoryFormBinding(vi.fn().mockResolvedValue({ data: { ok: true } }))()

    form.requestSubmit()

    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/admin/categorie?salvato=1'))
  })
})

describe('il form di una categoria nuova', () => {
  it('legge il codice e la posizione', () => {
    expect(buildNewCategoryPayload(renderNew('4'))).toEqual({ code: 'belts', position: 4 })
  })

  it('crea la categoria e torna all’elenco', async () => {
    const form = renderNew('')
    const submit = vi.fn().mockResolvedValue({ data: { id: 'c9' } })
    createNewCategoryFormBinding(submit)()

    form.requestSubmit()

    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/admin/categorie?salvato=1'))
    expect(submit).toHaveBeenCalledWith({ code: 'belts', position: 0 })
  })
})
