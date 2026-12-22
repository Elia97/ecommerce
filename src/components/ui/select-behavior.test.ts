// @vitest-environment happy-dom
import { activate, listbox, native, renderSelect, trigger } from '@test/helpers/select-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

beforeEach(() => {
  vi.resetModules()
})

afterEach(() => {
  document.body.innerHTML = ''
})

describe('select activation hands the field wiring to the visible control', () => {
  it('moves the id, so the label names and activates the trigger', async () => {
    renderSelect()
    await activate()

    expect(trigger().id).toBe('topic')
    expect(native().hasAttribute('id')).toBe(false)
    expect(document.querySelector('label')?.htmlFor).toBe('topic')
  })

  it('moves aria-describedby, so the error is announced on the trigger', async () => {
    renderSelect()
    await activate()

    expect(trigger().getAttribute('aria-describedby')).toBe('topic-error')
    expect(native().hasAttribute('aria-describedby')).toBe(false)
  })

  it('points the trigger at the listbox it controls', async () => {
    renderSelect()
    await activate()

    expect(listbox().id).toBe('topic-listbox')
    expect(trigger().getAttribute('aria-controls')).toBe('topic-listbox')
  })

  it('carries required and disabled across', async () => {
    renderSelect({ required: true })
    await activate()

    expect(trigger().getAttribute('aria-required')).toBe('true')
    expect(trigger().disabled).toBe(false)
  })

  it('keeps name on the native, which is what still submits', async () => {
    renderSelect()
    await activate()

    expect(native().name).toBe('topic')
  })
})

describe('il nome che il select prende fuori da una label passa al trigger', () => {
  it('porta aria-label sul trigger, così un select senza etichetta tiene il nome', async () => {
    renderSelect()
    native().removeAttribute('id')
    native().setAttribute('aria-label', 'Colore')
    await activate()

    expect(trigger().getAttribute('aria-label')).toBe('Colore')
    expect(native().hasAttribute('aria-label')).toBe(false)
  })

  it('porta aria-labelledby sul trigger', async () => {
    renderSelect()
    native().setAttribute('aria-labelledby', 'topic-heading')
    await activate()

    expect(trigger().getAttribute('aria-labelledby')).toBe('topic-heading')
    expect(native().hasAttribute('aria-labelledby')).toBe(false)
  })
})

describe('select initial state', () => {
  it('marks the pre-selected option instead of leaving every option unselected', async () => {
    renderSelect({ value: 'preventivo' })
    await activate()

    const selected = listbox().querySelectorAll('[aria-selected="true"]')
    expect(selected).toHaveLength(1)
    expect((selected[0] as HTMLElement).dataset.value).toBe('preventivo')
  })

  it('marks nothing while the placeholder is current', async () => {
    renderSelect()
    await activate()

    expect(listbox().querySelectorAll('[aria-selected="true"]')).toHaveLength(0)
  })
})

describe('select stays the form-facing source of truth', () => {
  it('writes the chosen value back into the native and re-dispatches change', async () => {
    renderSelect()
    await activate()
    const changes = vi.fn()
    native().addEventListener('change', changes)

    trigger().click()
    listbox().querySelector<HTMLElement>('[data-value="consulenza"]')?.click()

    expect(native().value).toBe('consulenza')
    expect(changes).toHaveBeenCalledTimes(1)
    expect(trigger().getAttribute('aria-expanded')).toBe('false')
  })

  it('riporta vuoto un select facoltativo quando si sceglie la voce vuota', async () => {
    renderSelect({ value: 'preventivo', required: false })
    await activate()

    trigger().click()
    listbox().querySelector<HTMLElement>('[data-value=""]')?.click()

    const label = trigger().querySelector('[data-select-value]')
    expect(native().value).toBe('')
    expect(label?.textContent).toBe('Scegli')
    expect(label?.classList.contains('text-muted-foreground')).toBe(true)
    expect(listbox().querySelector('[aria-selected="true"]')?.getAttribute('data-value')).toBe('')
  })
})
