import { isInputError } from 'astro:actions'

import type { Locale } from '@/lib/db/schema/columns'
import { createMotionBinding } from '@/lib/motion'

import { pageLocales } from '@/i18n/locales'

import { activateLocale, localeOf, markInvalidLocales } from './locale-tabs-behavior'

export type AdminSubmit<P, D> = (payload: P) => Promise<{ data?: D | undefined; error?: unknown }>

type AdminFormConfig<P, D> = {
  selector: string
  buildPayload: (form: HTMLFormElement) => P
  submit: AdminSubmit<P, D>
  next: (data: D, form: HTMLFormElement) => string
}

type Issue = { path: readonly PropertyKey[]; message: string; code?: string }

const FIELD_ERROR = 'data-admin-field-error'

const sources = new WeakMap<object, Element>()

export function readData(element: HTMLElement, key: string): string {
  return element.dataset[key] ?? ''
}

export function isLocale(value: string | undefined): value is Locale {
  return value !== undefined && pageLocales().includes(value)
}

export function fieldValue(scope: ParentNode, selector: string): string {
  return scope.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(selector)?.value.trim() ?? ''
}

export function fieldChecked(scope: ParentNode, selector: string): boolean {
  return scope.querySelector<HTMLInputElement>(selector)?.checked ?? false
}

export function readFrom<T extends object>(element: Element, value: T): T {
  sources.set(value, element)
  return value
}

const controlsIn = (scope: Element): HTMLElement[] => [
  ...scope.querySelectorAll<HTMLElement>('input, textarea, select'),
]

const carriesField = (control: HTMLElement, key: string): boolean =>
  Object.entries(control.dataset).some(([name, value]) => name.endsWith('Field') && value === key)

function controlForIssue(form: HTMLFormElement, payload: unknown, path: readonly PropertyKey[]): HTMLElement | null {
  const key = path.at(-1)
  if (typeof key !== 'string') return null
  let scope: Element = form
  let value = payload
  for (const segment of path.slice(0, -1)) {
    const next = (value as Record<PropertyKey, unknown>)[segment]
    if (typeof next !== 'object' || next === null) return null
    if (typeof segment === 'number' && !sources.has(next)) return null
    value = next
    scope = sources.get(next) ?? scope
  }
  return controlsIn(scope).find((control) => carriesField(control, key)) ?? null
}

let errorCount = 0

const isCheckbox = (control: HTMLElement): boolean => control instanceof HTMLInputElement && control.type === 'checkbox'

function showFieldError(control: HTMLElement, message: string): void {
  errorCount += 1
  const error = document.createElement('p')
  error.id = `admin-field-error-${errorCount}`
  error.setAttribute(FIELD_ERROR, '')
  error.className = 'font-medium text-destructive text-sm leading-snug'
  error.textContent = message
  const host = isCheckbox(control) ? control.nextElementSibling : control.closest('[role="group"]')
  if (host) host.append(error)
  else control.after(error)
  control.setAttribute('aria-invalid', 'true')
  const describedBy = control.getAttribute('aria-describedby')
  control.setAttribute('aria-describedby', describedBy ? `${describedBy} ${error.id}` : error.id)
}

function clearFieldErrors(form: HTMLFormElement): void {
  for (const error of form.querySelectorAll<HTMLElement>(`[${FIELD_ERROR}]`)) {
    for (const control of form.querySelectorAll(`[aria-describedby~="${error.id}"]`)) {
      const rest = (control.getAttribute('aria-describedby') as string).split(' ').filter((id) => id !== error.id)
      if (rest.length > 0) control.setAttribute('aria-describedby', rest.join(' '))
      else control.removeAttribute('aria-describedby')
      control.removeAttribute('aria-invalid')
    }
    error.remove()
  }
  markInvalidLocales(form, new Set())
}

function revealFirst(form: HTMLFormElement, controls: readonly HTMLElement[]): void {
  markInvalidLocales(form, new Set(controls.map(localeOf)))
  const [first] = controls
  if (!first) return
  for (const control of controls) {
    const details = control.closest('details')
    if (details) details.open = true
  }
  activateLocale(form, localeOf(first))
  first.focus({ preventScroll: true })
  first.scrollIntoView({ block: 'nearest' })
}

function placeIssues(form: HTMLFormElement, payload: unknown, issues: readonly Issue[]): Issue[] {
  const placed: HTMLElement[] = []
  const unplaced: Issue[] = []
  for (const issue of issues) {
    const control = controlForIssue(form, payload, issue.path)
    if (!control) unplaced.push(issue)
    else if (!placed.includes(control)) {
      showFieldError(control, issue.message)
      placed.push(control)
    }
  }
  revealFirst(form, placed)
  return unplaced
}

function setPending(form: HTMLFormElement, pending: boolean): void {
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')
  if (button) button.disabled = pending
}

const TOLD_CODES: readonly unknown[] = ['CONFLICT', 'NOT_FOUND']

export function isToldError(error: unknown): error is Error {
  return error instanceof Error && 'code' in error && TOLD_CODES.includes(error.code)
}

function failureMessage(form: HTMLFormElement, feedback: HTMLElement, error: unknown, payload: unknown): string {
  if (isToldError(error)) return error.message
  if (!isInputError(error) || error.issues.length === 0) return readData(feedback, 'i18nFailed')
  const [first] = placeIssues(form, payload, error.issues as Issue[])
  if (!first) return ''
  return first.code === 'custom' ? first.message : readData(feedback, 'i18nFailed')
}

function reportFailure(form: HTMLFormElement, error: unknown, payload: unknown): void {
  const feedback = form.querySelector<HTMLElement>('[data-form-feedback]')
  if (feedback) feedback.textContent = failureMessage(form, feedback, error, payload)
}

async function runAdminForm<P, D>(form: HTMLFormElement, config: AdminFormConfig<P, D>): Promise<void> {
  setPending(form, true)
  clearFieldErrors(form)
  let payload: P | undefined
  try {
    payload = config.buildPayload(form)
    const { data, error } = await config.submit(payload)
    if (error || !data) throw error
    window.location.assign(config.next(data, form))
  } catch (error) {
    reportFailure(form, error, payload)
    setPending(form, false)
  }
}

export function createAdminFormBinding<P, D>(config: AdminFormConfig<P, D>): () => void {
  function handleSubmit(event: SubmitEvent): void {
    event.preventDefault()
    void runAdminForm(event.currentTarget as HTMLFormElement, config)
  }

  function setup(): void {
    for (const form of document.querySelectorAll<HTMLFormElement>(config.selector)) {
      form.addEventListener('submit', handleSubmit)
    }
  }

  function cleanup(): void {
    for (const form of document.querySelectorAll<HTMLFormElement>(config.selector)) {
      form.removeEventListener('submit', handleSubmit)
    }
  }

  return createMotionBinding(setup, cleanup)
}
