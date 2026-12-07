// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { buildProductCategoriesPayload, createProductCategoriesFormBinding } from '@/components/admin/relation-behavior'
import { choicesOf, createRowListBinding } from '@/components/admin/row-list'

const row = (value: string) =>
  `<li data-relation-row>
  <select data-choice><option value=""></option><option value="a">A</option><option value="b">B</option><option value="c">C</option></select>
  <button type="button" data-relation-action="up">su</button>
  <button type="button" data-relation-action="down">giù</button>
  <button type="button" data-relation-action="remove">togli</button>
  <button type="button" data-relation-action="other">altro</button>
</li>`.replace(`value="${value}"`, `value="${value}" selected`)

function render(values: string[]): HTMLFormElement {
  document.body.innerHTML = `<form data-product-categories-form data-product-id="p1">
    <ul data-relation-list>
      ${values.map(row).join('')}
      <template><li data-relation-row><div data-select-root><select data-choice data-select-native>
        <option value="">Scegli</option><option value="c">C</option></select></div></li></template>
    </ul>
    <button type="button" data-relation-action="add">aggiungi</button>
    <button type="button" data-relation-action="up">fuori riga</button>
    <p>testo</p>
    <button type="submit">Salva</button>
  </form>`
  const form = document.querySelector('form') as HTMLFormElement
  form.querySelectorAll<HTMLSelectElement>('[data-choice]').forEach((select, index) => {
    select.value = values[index] ?? ''
  })
  createRowListBinding('[data-product-categories-form]')()
  return form
}

const action = (index: number, name: string) =>
  (document.querySelectorAll('[data-relation-row]')[index]?.querySelector(`[data-relation-action="${name}"]`) ??
    document.querySelector(`form > [data-relation-action="${name}"]`)) as HTMLElement

afterEach(() => {
  vi.restoreAllMocks()
  document.dispatchEvent(new Event('astro:before-swap'))
  document.body.innerHTML = ''
})

describe('le righe di una relazione', () => {
  it('legge le scelte nell’ordine delle righe, saltando quelle vuote', () => {
    expect(choicesOf(render(['b', '', 'a']))).toEqual(['b', 'a'])
  })

  it('sposta una riga in su e in giù, e si ferma ai bordi della lista', () => {
    const form = render(['a', 'b'])

    action(1, 'up').click()
    expect(choicesOf(form)).toEqual(['b', 'a'])
    action(0, 'up').click()
    action(1, 'down').click()
    expect(choicesOf(form)).toEqual(['b', 'a'])
    action(0, 'down').click()
    expect(choicesOf(form)).toEqual(['a', 'b'])
  })

  it('toglie una riga, e ignora un’azione sconosciuta, un’azione fuori riga e un clic fuori dalle azioni', () => {
    const form = render(['a', 'b'])

    action(0, 'other').click()
    action(9, 'up').click()
    ;(form.querySelector('p') as HTMLElement).click()
    expect(choicesOf(form)).toEqual(['a', 'b'])
    action(0, 'remove').click()
    expect(choicesOf(form)).toEqual(['b'])
  })

  it('aggiunge una riga vuota dal modello, con il suo menu già legato', () => {
    const form = render(['a'])

    action(9, 'add').click()

    const added = form.querySelectorAll('[data-relation-row]')[1] as HTMLElement
    expect(added.querySelector('[data-select-root]')).not.toBeNull()
    expect(choicesOf(form)).toEqual(['a'])
  })

  it('smette di ascoltare al cambio di pagina', () => {
    const form = render(['a', 'b'])
    document.dispatchEvent(new Event('astro:before-swap'))

    action(0, 'remove').click()

    expect(choicesOf(form)).toEqual(['a', 'b'])
  })
})

describe('le categorie del prodotto', () => {
  beforeEach(() => {
    vi.spyOn(window.location, 'assign').mockImplementation(() => undefined)
  })

  it('manda le categorie scelte e torna alla loro scheda', async () => {
    const form = render(['b', 'a'])
    const submit = vi.fn().mockResolvedValue({ data: { ok: true } })
    createProductCategoriesFormBinding(submit)()

    form.requestSubmit()

    await vi.waitFor(() =>
      expect(window.location.assign).toHaveBeenCalledWith('/admin/prodotti/p1?scheda=categories&salvato=1'),
    )
    expect(submit).toHaveBeenCalledWith(buildProductCategoriesPayload(form))
    expect(buildProductCategoriesPayload(form)).toEqual({ productId: 'p1', categoryIds: ['b', 'a'] })
  })
})
