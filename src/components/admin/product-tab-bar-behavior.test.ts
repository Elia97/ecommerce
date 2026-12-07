// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'

import { createProductTabBarBinding, revealCurrentTab } from '@/components/admin/product-tab-bar-behavior'

function render(current: boolean): HTMLElement {
  document.body.innerHTML = `<nav data-product-tab-bar><a href="#">Dati</a><a href="#" ${current ? 'aria-current="page"' : ''}>Prezzi</a></nav>`
  return document.querySelector('nav') as HTMLElement
}

function place(
  bar: HTMLElement,
  { left, width, clientWidth, scrollLeft }: { left: number; width: number; clientWidth: number; scrollLeft: number },
): HTMLElement {
  const link = bar.querySelector('[aria-current]') as HTMLElement
  Object.defineProperties(link, { offsetLeft: { value: left }, offsetWidth: { value: width } })
  Object.defineProperty(bar, 'clientWidth', { value: clientWidth })
  bar.scrollLeft = scrollLeft
  return link
}

afterEach(() => {
  document.dispatchEvent(new Event('astro:before-swap'))
  document.body.innerHTML = ''
})

describe('la barra delle schede del prodotto', () => {
  it('centra la scheda corrente quando esce dalla parte visibile', () => {
    const bar = render(true)
    place(bar, { left: 400, width: 100, clientWidth: 300, scrollLeft: 0 })

    revealCurrentTab(bar)

    expect(bar.scrollLeft).toBe(300)
  })

  it('non scorre quando la scheda corrente è già visibile', () => {
    const bar = render(true)
    place(bar, { left: 50, width: 100, clientWidth: 300, scrollLeft: 0 })

    revealCurrentTab(bar)

    expect(bar.scrollLeft).toBe(0)
  })

  it('scorre anche quando la scheda sta prima della parte visibile', () => {
    const bar = render(true)
    place(bar, { left: 300, width: 100, clientWidth: 300, scrollLeft: 400 })

    revealCurrentTab(bar)

    expect(bar.scrollLeft).toBe(200)
  })

  it('lascia stare una barra senza scheda corrente, e le cerca tutte al caricamento della pagina', () => {
    const bar = render(false)
    bar.scrollLeft = 20

    createProductTabBarBinding()()
    document.dispatchEvent(new Event('astro:before-swap'))

    expect(bar.scrollLeft).toBe(20)
  })
})
