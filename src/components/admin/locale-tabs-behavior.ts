import { createMotionBinding } from '@/lib/motion'

const TAB = '[data-locale-tab]'
const BLOCK = '[data-locale-block]'
const REQUIRED = '[data-locale-required]'

type TextControl = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

export function localeTabId(prefix: string, locale: string): string {
  return `${prefix}-tab-${locale}`
}

function tabsOf(form: HTMLFormElement): HTMLButtonElement[] {
  return [...form.querySelectorAll<HTMLButtonElement>(TAB)]
}

export function localeOf(element: Element): string | undefined {
  return element.closest<HTMLElement>(BLOCK)?.dataset.locale
}

export function activateLocale(form: HTMLFormElement, locale: string | undefined): void {
  const tabs = tabsOf(form)
  if (!tabs.some((tab) => tab.dataset.localeTab === locale)) return
  for (const tab of tabs) {
    const selected = tab.dataset.localeTab === locale
    tab.setAttribute('aria-selected', String(selected))
    tab.tabIndex = selected ? 0 : -1
  }
  for (const block of form.querySelectorAll<HTMLElement>(BLOCK)) block.hidden = block.dataset.locale !== locale
}

const isFilled = (control: TextControl): boolean => control.value.trim() !== ''

function missingLocales(form: HTMLFormElement): Set<string> {
  const missing = new Set<string>()
  for (const control of form.querySelectorAll<TextControl>(REQUIRED)) {
    const locale = localeOf(control)
    if (!control.disabled && locale !== undefined && !isFilled(control)) missing.add(locale)
  }
  return missing
}

function renderLocaleStatus(form: HTMLFormElement): void {
  const missing: ReadonlySet<string | undefined> = missingLocales(form)
  for (const tab of tabsOf(form)) {
    const status = missing.has(tab.dataset.localeTab) ? 'missing' : 'complete'
    tab.dataset.status = status
    const text = (tab.closest('[data-locale-tabs]') as Element).getAttribute(`data-i18n-${status}`)
    for (const label of tab.querySelectorAll('[data-locale-status]')) label.textContent = text
  }
}

export function markInvalidLocales(form: HTMLFormElement, locales: ReadonlySet<string | undefined>): void {
  for (const tab of tabsOf(form)) {
    for (const marker of tab.querySelectorAll<HTMLElement>('[data-locale-invalid]')) {
      marker.hidden = !locales.has(tab.dataset.localeTab)
    }
  }
}

const STEPS: Record<string, (index: number, count: number) => number> = {
  ArrowRight: (index, count) => (index + 1) % count,
  ArrowLeft: (index, count) => (index - 1 + count) % count,
  Home: () => 0,
  End: (_, count) => count - 1,
}

const formOf = (event: Event): HTMLFormElement => event.currentTarget as HTMLFormElement

const tabOf = (event: Event): HTMLButtonElement | null => (event.target as Element).closest<HTMLButtonElement>(TAB)

function handleClick(event: MouseEvent): void {
  const tab = tabOf(event)
  if (tab) activateLocale(formOf(event), tab.dataset.localeTab)
}

function handleKeydown(event: KeyboardEvent): void {
  const form = formOf(event)
  const tab = tabOf(event)
  const step = STEPS[event.key]
  if (!tab || !step) return
  event.preventDefault()
  const tabs = tabsOf(form)
  const next = tabs[step(tabs.indexOf(tab), tabs.length)] as HTMLButtonElement
  activateLocale(form, next.dataset.localeTab)
  next.focus({ preventScroll: true })
}

function handleInput(event: Event): void {
  renderLocaleStatus(formOf(event))
}

const isInvalid = (element: Element): boolean =>
  (element as HTMLInputElement).willValidate && !(element as HTMLInputElement).validity.valid

// Chromium rifiuta in silenzio l'invio con un campo non valido in un pannello `hidden` («is not focusable»).
function handleInvalid(event: Event): void {
  const form = formOf(event)
  if ([...form.elements].find(isInvalid) !== event.target) return
  const block = (event.target as Element).closest<HTMLElement>(BLOCK)
  if (block?.hidden) activateLocale(form, block.dataset.locale)
}

function labelPanels(form: HTMLFormElement): void {
  const tabs = new Map(tabsOf(form).map((tab) => [tab.dataset.localeTab, tab.id]))
  for (const block of form.querySelectorAll<HTMLElement>(BLOCK)) {
    const tab = tabs.get(block.dataset.locale)
    if (tab === undefined) continue
    block.setAttribute('role', 'tabpanel')
    block.setAttribute('aria-labelledby', tab)
  }
}

const formsWithTabs = (): HTMLFormElement[] =>
  [...document.querySelectorAll('form')].filter((form) => form.querySelector('[data-locale-tabs]') !== null)

export function createLocaleTabsBinding(): () => void {
  function setup(): void {
    for (const form of formsWithTabs()) {
      labelPanels(form)
      renderLocaleStatus(form)
      form.addEventListener('click', handleClick)
      form.addEventListener('keydown', handleKeydown)
      form.addEventListener('input', handleInput)
      form.addEventListener('invalid', handleInvalid, true)
    }
  }

  function cleanup(): void {
    for (const form of formsWithTabs()) {
      form.removeEventListener('click', handleClick)
      form.removeEventListener('keydown', handleKeydown)
      form.removeEventListener('input', handleInput)
      form.removeEventListener('invalid', handleInvalid, true)
    }
  }

  return createMotionBinding(setup, cleanup)
}
