import { createMotionBinding } from '@/lib/motion'

export function revealCurrentTab(bar: HTMLElement): void {
  const current = bar.querySelector<HTMLElement>('[aria-current="page"]')
  if (!current) return
  const start = current.offsetLeft
  const end = start + current.offsetWidth
  if (start >= bar.scrollLeft && end <= bar.scrollLeft + bar.clientWidth) return
  bar.scrollLeft = start - (bar.clientWidth - current.offsetWidth) / 2
}

export function createProductTabBarBinding(): () => void {
  return createMotionBinding(
    () => {
      for (const bar of document.querySelectorAll<HTMLElement>('[data-product-tab-bar]')) revealCurrentTab(bar)
    },
    () => {},
  )
}
