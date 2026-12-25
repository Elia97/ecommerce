// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createAnimationBinding, createMotionBinding } from '@/lib/motion'

let listeners: Array<(event: { matches: boolean }) => void> = []

function changeReducedMotion(reduced: boolean): void {
  for (const listener of listeners) listener({ matches: reduced })
}

beforeEach(() => {
  listeners = []
  vi.stubGlobal('matchMedia', () => ({
    addEventListener: (_: string, listener: (event: { matches: boolean }) => void) => listeners.push(listener),
  }))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('createMotionBinding', () => {
  it('leaves a behaviour that is not an animation alone when the preference changes', () => {
    const setup = vi.fn()
    const cleanup = vi.fn()
    createMotionBinding(setup, cleanup)()

    changeReducedMotion(true)
    changeReducedMotion(false)

    expect(setup).toHaveBeenCalledTimes(1)
    expect(cleanup).not.toHaveBeenCalled()
  })
})

describe('createAnimationBinding', () => {
  it('keeps the navigation lifecycle of createMotionBinding', () => {
    const setup = vi.fn()
    const cleanup = vi.fn()
    createAnimationBinding(setup, cleanup)()

    document.dispatchEvent(new Event('astro:page-load'))
    expect(setup).toHaveBeenCalledTimes(2)

    document.dispatchEvent(new Event('astro:before-swap'))
    expect(cleanup).toHaveBeenCalledTimes(1)
  })

  it('listens to the preference once, even when the component script runs again', () => {
    const bind = createAnimationBinding(vi.fn(), vi.fn())

    bind()
    bind()

    expect(listeners).toHaveLength(1)
  })

  it('tears down when reduced motion is turned on and sets up again when it is turned off', () => {
    const setup = vi.fn()
    const cleanup = vi.fn()
    createAnimationBinding(setup, cleanup)()

    changeReducedMotion(true)
    expect(cleanup).toHaveBeenCalledTimes(1)
    expect(setup).toHaveBeenCalledTimes(1)

    changeReducedMotion(false)
    expect(cleanup).toHaveBeenCalledTimes(1)
    expect(setup).toHaveBeenCalledTimes(2)
  })

  it('calls onReduce instead of cleanup, which stays on the page swap', () => {
    const cleanup = vi.fn()
    const onReduce = vi.fn()
    createAnimationBinding(vi.fn(), cleanup, onReduce)()

    changeReducedMotion(true)
    expect(onReduce).toHaveBeenCalledTimes(1)
    expect(cleanup).not.toHaveBeenCalled()

    document.dispatchEvent(new Event('astro:before-swap'))
    expect(cleanup).toHaveBeenCalledTimes(1)
  })
})
