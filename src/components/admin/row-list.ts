import { setupSelect } from '@/components/ui/select-behavior'

import { createMotionBinding } from '@/lib/motion'

import { fieldValue } from './admin-form'

const ROW = '[data-relation-row]'

export type Choice = { id: string; code: string; name: string }

export function choicesOf(form: HTMLElement): string[] {
  return [...form.querySelectorAll<HTMLElement>(ROW)]
    .map((row) => fieldValue(row, '[data-choice]'))
    .filter((choice) => choice !== '')
}

function appendRow(form: HTMLElement): void {
  const list = form.querySelector('[data-relation-list]') as HTMLElement
  const template = list.querySelector('template') as HTMLTemplateElement
  const row = template.content.cloneNode(true) as DocumentFragment
  const selects = [...row.querySelectorAll<HTMLElement>('[data-select-root]')]
  list.append(row)
  for (const select of selects) setupSelect(select)
}

function moveRow(row: HTMLElement, up: boolean): void {
  const sibling = up ? row.previousElementSibling : row.nextElementSibling
  if (!(sibling instanceof HTMLElement) || !sibling.matches(ROW)) return
  if (up) sibling.before(row)
  else sibling.after(row)
}

function applyAction(form: HTMLElement, action: string | undefined, row: HTMLElement | null): void {
  if (action === 'add') {
    appendRow(form)
    return
  }
  if (!row) return
  if (action === 'remove') row.remove()
  else if (action === 'up') moveRow(row, true)
  else if (action === 'down') moveRow(row, false)
}

export function createRowListBinding(selector: string): () => void {
  function handleClick(event: Event): void {
    const trigger = (event.target as Element).closest<HTMLElement>('[data-relation-action]')
    if (!trigger) return
    applyAction(event.currentTarget as HTMLElement, trigger.dataset.relationAction, trigger.closest<HTMLElement>(ROW))
  }

  function setup(): void {
    for (const form of document.querySelectorAll<HTMLElement>(selector)) {
      form.addEventListener('click', handleClick)
    }
  }

  function cleanup(): void {
    for (const form of document.querySelectorAll<HTMLElement>(selector)) {
      form.removeEventListener('click', handleClick)
    }
  }

  return createMotionBinding(setup, cleanup)
}
