import { describe, expect, it } from 'vitest'

import { stylesheet, utility } from '../../test/helpers/css-tokens.ts'

const BREAKPOINTS = ['sm', 'md', 'lg', 'xl', '2xl'] as const

const atBreakpoint = (breakpoint: string) => {
  const css = stylesheet('tokens.css')
  const start = css.indexOf(`@variant ${breakpoint} {`)
  return start === -1 ? '' : css.slice(start, css.indexOf('}', start))
}

describe('i token del container', () => {
  it.each(['container-gutter', 'container-max-width'])('tokens.css porta --%s', (token) => {
    expect(stylesheet('tokens.css')).toContain(`--${token}:`)
  })

  it.each(BREAKPOINTS)('da %s la larghezza massima è quella del breakpoint', (breakpoint) => {
    expect(atBreakpoint(breakpoint)).toContain(`--container-max-width: var(--breakpoint-${breakpoint});`)
  })

  it('il margine laterale cresce da sm', () => {
    expect(atBreakpoint('sm')).toContain('--container-gutter:')
  })

  it('container prende margine e larghezza massima dai token', () => {
    expect(utility('container')).toContain('padding-inline: var(--container-gutter);')
    expect(utility('container')).toContain('max-width: var(--container-max-width);')
  })
})
