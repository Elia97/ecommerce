import { createMotionBinding } from '@/lib/motion'

import { isToldError, readData } from './admin-form'
import { parseAmountCents } from './grid-model'

type CellEdit = { variantId: string; sku?: string; amountCents?: number | null }

type SaveGrid = (input: { priceListId: string; edits: CellEdit[] }) => Promise<{ error?: unknown }>

type GridElements = {
  root: HTMLElement
  save: HTMLButtonElement
  feedback: HTMLElement
  count: HTMLElement
  priceListId: string
  hint: string | undefined
  saving: boolean
}

type Collected = { edits: CellEdit[]; taken: [HTMLInputElement, string][]; illegible: number }

const FIELD = '[data-field]'

function savedMessage(root: HTMLElement, illegible: number): string {
  if (illegible === 0) return readData(root, 'i18nSaved')
  if (illegible === 1) return readData(root, 'i18nIllegibleOne')
  return readData(root, 'i18nIllegibleMany').replace('{count}', String(illegible))
}

function modifiedMessage(root: HTMLElement, modified: number): string {
  if (modified === 0) return ''
  if (modified === 1) return readData(root, 'i18nModifiedOne')
  return readData(root, 'i18nModifiedMany').replace('{count}', String(modified))
}

function applyField(edit: CellEdit, input: HTMLInputElement): boolean {
  if (input.dataset.field === 'sku') {
    edit.sku = input.value.trim()
    return true
  }
  const amountCents = parseAmountCents(input.value)
  if (amountCents === undefined) return false
  edit.amountCents = amountCents
  return true
}

function changed(input: HTMLInputElement): boolean {
  return input.value !== input.defaultValue
}

function editFor(cell: HTMLElement, collected: Collected): CellEdit | undefined {
  const dirty = [...cell.querySelectorAll<HTMLInputElement>(FIELD)].filter(changed)
  if (dirty.length === 0) return undefined
  const edit: CellEdit = { variantId: readData(cell, 'variantId') }
  for (const input of dirty) {
    if (applyField(edit, input)) collected.taken.push([input, input.value])
    else collected.illegible += 1
  }
  return Object.keys(edit).length > 1 ? edit : undefined
}

function collect(root: ParentNode): Collected {
  const collected: Collected = { edits: [], taken: [], illegible: 0 }
  for (const cell of root.querySelectorAll<HTMLElement>('[data-variant-id]')) {
    const edit = editFor(cell, collected)
    if (edit) collected.edits.push(edit)
  }
  return collected
}

function fillFromHeader(root: ParentNode, source: HTMLInputElement): void {
  if (source.value === '') return
  const { fillScope, fillKey, fillField } = source.dataset
  for (const target of root.querySelectorAll<HTMLInputElement>(
    `[data-${fillScope}="${fillKey}"] [data-field="${fillField}"]`,
  )) {
    target.value = source.value
  }
}

function showFeedback(feedback: HTMLElement, message: string, failed: boolean): void {
  feedback.textContent = message
  feedback.classList.toggle('text-destructive', failed)
  feedback.classList.toggle('text-muted-foreground', !failed)
}

function markField(input: HTMLInputElement, hint: string | undefined): boolean {
  const dirty = changed(input)
  if (dirty && hint) input.setAttribute('aria-describedby', hint)
  else input.removeAttribute('aria-describedby')
  return dirty
}

function markCells(root: ParentNode, hint: string | undefined): number {
  let modified = 0
  for (const cell of root.querySelectorAll<HTMLElement>('[data-variant-id]')) {
    const dirty = [...cell.querySelectorAll<HTMLInputElement>(FIELD)].map((input) => markField(input, hint))
    if (cell.toggleAttribute('data-modified', dirty.includes(true))) modified += 1
  }
  return modified
}

function refresh({ root, save, count, saving, hint }: GridElements): void {
  save.disabled = saving || collect(root).edits.length === 0
  const message = modifiedMessage(root, markCells(root, hint))
  if (count.textContent !== message) count.textContent = message
}

async function saveEdits(elements: GridElements, submit: SaveGrid): Promise<void> {
  const { root, save, feedback, priceListId } = elements
  const { edits, taken, illegible } = collect(root)
  elements.saving = true
  save.disabled = true
  try {
    const { error } = await submit({ priceListId, edits })
    if (error) throw error
    for (const [input, sent] of taken) input.defaultValue = sent
    showFeedback(feedback, savedMessage(root, illegible), illegible > 0)
  } catch (error) {
    showFeedback(feedback, isToldError(error) ? error.message : readData(root, 'i18nFailed'), true)
  } finally {
    elements.saving = false
    refresh(elements)
  }
}

function findGrid(root: HTMLElement): GridElements | undefined {
  const save = root.querySelector<HTMLButtonElement>('[data-grid-save]')
  const feedback = root.querySelector<HTMLElement>('[data-grid-feedback]')
  const count = root.querySelector<HTMLElement>('[data-grid-count]')
  const priceListId = readData(root, 'priceListId')
  if (!save || !feedback || !count || priceListId === '') return undefined
  const hint = root.querySelector<HTMLElement>('[data-legend-modified]')?.id
  return { root, save, feedback, count, priceListId, hint, saving: false }
}

function bindGrid(elements: GridElements, submit: SaveGrid): () => void {
  const { root, save } = elements
  const onInput = (event: Event) => {
    const target = event.target
    if (target instanceof HTMLInputElement && target.dataset.fillScope) fillFromHeader(root, target)
    refresh(elements)
  }
  const onSave = () => {
    void saveEdits(elements, submit)
  }
  const onBeforeUnload = (event: Event) => {
    if ([...root.querySelectorAll<HTMLInputElement>(FIELD)].some(changed)) event.preventDefault()
  }
  root.addEventListener('input', onInput)
  save.addEventListener('click', onSave)
  window.addEventListener('beforeunload', onBeforeUnload)
  return () => {
    root.removeEventListener('input', onInput)
    save.removeEventListener('click', onSave)
    window.removeEventListener('beforeunload', onBeforeUnload)
  }
}

const bound = new WeakSet<HTMLElement>()
const cleanups: Array<() => void> = []

export function createGridBinding(submit: SaveGrid): () => void {
  function setup(): void {
    for (const root of document.querySelectorAll<HTMLElement>('[data-product-grid]')) {
      const elements = findGrid(root)
      if (!elements || bound.has(root)) continue
      bound.add(root)
      refresh(elements)
      const dispose = bindGrid(elements, submit)
      cleanups.push(() => {
        bound.delete(root)
        dispose()
      })
    }
  }

  function cleanup(): void {
    for (const dispose of cleanups.splice(0)) dispose()
  }

  return createMotionBinding(setup, cleanup)
}
