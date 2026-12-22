import { readFileSync } from 'node:fs'
import { renderToFragment } from '@test/container'
import { describe, expect, it } from 'vitest'

import Badge from '@/components/ui/badge.astro'
import Button from '@/components/ui/button.astro'
import Label from '@/components/ui/field/label.astro'
import Heading from '@/components/ui/heading.astro'
import SectionLabel from '@/components/ui/section-label.astro'

import { stylesheet, utility } from '../../test/helpers/css-tokens.ts'

const ROLES = ['control', 'label', 'badge', 'heading', 'eyebrow', 'wordmark'] as const
const PROPERTIES = ['font-family', 'font-weight', 'text-transform', 'letter-spacing'] as const
const PRIMITIVES = [
  ['Button', Button, 'control', {}],
  ['Label', Label, 'label', {}],
  ['Badge', Badge, 'badge', {}],
  ['SectionLabel', SectionLabel, 'eyebrow', { label: 'Save' }],
  ['Heading display', Heading, 'heading-display', { size: 'display' }],
  ['Heading h1', Heading, 'heading', { size: 'h1' }],
  ['Heading h2', Heading, 'heading', { size: 'h2' }],
  ['Heading h3', Heading, 'heading-minor', { size: 'h3' }],
  ['Heading h4', Heading, 'heading-minor', { size: 'h4' }],
] as const
const TYPOGRAPHY_CLASS = /^(?:font-|tracking-|uppercase$|lowercase$|capitalize$|normal-case$)/

describe.each(ROLES)('ruolo %s', (role) => {
  it.each(PROPERTIES)('tokens.css porta il token di %s', (property) => {
    expect(stylesheet('tokens.css')).toContain(`--${role}-${property}:`)
  })

  it.each(PROPERTIES)(`type-${role} prende %s dal token del ruolo`, (property) => {
    expect(utility(`type-${role}`)).toContain(`${property}: var(--${role}-${property});`)
  })
})

describe('le fasce dei titoli', () => {
  it.each([
    ['type-heading-minor', 'font-weight', 'heading-minor-font-weight'],
    ['type-heading-display', 'letter-spacing', 'heading-display-letter-spacing'],
  ])('%s prende %s da --%s, che tokens.css porta', (name, property, token) => {
    expect(utility(name)).toContain(`${property}: var(--${token});`)
    expect(stylesheet('tokens.css')).toContain(`--${token}:`)
  })
})

describe.each(PRIMITIVES)('%s', (_name, primitive, role, props) => {
  it(`porta type-${role} e nessuna classe tipografica sua`, async () => {
    const fragment = await renderToFragment(primitive, { props, slots: { default: 'Save' } })
    const classes = (fragment.body.firstElementChild?.getAttribute('class') ?? '').split(' ')

    expect(classes).toContain(`type-${role}`)
    expect(classes.filter((name) => TYPOGRAPHY_CLASS.test(name.split(':').pop() ?? ''))).toEqual([])
  })
})

const HEADING_SIZES = ['display', 'h1', 'h2', 'h3', 'h4'] as const
const SIZE_CLASS = /^text-(?:xs|sm|base|lg|\d?xl)$/

describe.each(HEADING_SIZES)('la taglia %s dei titoli', (size) => {
  it('tokens.css porta corpo e interlinea', () => {
    expect(stylesheet('tokens.css')).toContain(`--heading-${size}-font-size:`)
    expect(stylesheet('tokens.css')).toContain(`--heading-${size}-line-height:`)
  })

  it(`heading-size-${size} li legge, e un leading-* passato da fuori vince`, () => {
    expect(utility(`heading-size-${size}`)).toContain(`font-size: var(--heading-${size}-font-size);`)
    expect(utility(`heading-size-${size}`)).toContain(
      `line-height: var(--tw-leading, var(--heading-${size}-line-height));`,
    )
  })

  it('Heading porta la utility e nessun corpo suo', async () => {
    const fragment = await renderToFragment(Heading, { props: { size }, slots: { default: 'Save' } })
    const classes = (fragment.body.firstElementChild?.getAttribute('class') ?? '').split(' ')

    expect(classes).toContain(`heading-size-${size}`)
    expect(classes.filter((name) => SIZE_CLASS.test(name.split(':').pop() ?? ''))).toEqual([])
  })
})

describe.each([
  ['eyebrow', 'eyebrow-size'],
  ['nav-link-mobile', 'nav-link-mobile-size'],
  ['wordmark', 'type-wordmark'],
])('il corpo di %s', (token, name) => {
  it('tokens.css porta corpo e interlinea', () => {
    expect(stylesheet('tokens.css')).toContain(`--${token}-font-size:`)
    expect(stylesheet('tokens.css')).toContain(`--${token}-line-height:`)
  })

  it(`${name} li legge, e un leading-* passato da fuori vince`, () => {
    expect(utility(name)).toContain(`font-size: var(--${token}-font-size);`)
    expect(utility(name)).toContain(`line-height: var(--tw-leading, var(--${token}-line-height));`)
  })
})

it('SectionLabel porta eyebrow-size e nessun corpo suo', async () => {
  const fragment = await renderToFragment(SectionLabel, { props: { label: 'Save' } })
  const classes = (fragment.body.firstElementChild?.getAttribute('class') ?? '').split(' ')

  expect(classes).toContain('eyebrow-size')
  expect(classes.filter((name) => SIZE_CLASS.test(name.split(':').pop() ?? ''))).toEqual([])
})

it('--font-mono legge --font-stack-mono e ripiega sullo stack mono di Tailwind', () => {
  const flat = (css: string) => css.replace(/\s+/g, '').replaceAll("'", '"')
  const theme = readFileSync(new URL('../../node_modules/tailwindcss/theme.css', import.meta.url), 'utf8')
  const [, stack] = flat(theme).match(/--font-mono:([^;]+);/) ?? []

  expect(stack).toContain('monospace')
  expect(flat(stylesheet('globals.css'))).toContain(`--font-mono:var(--font-stack-mono,${stack});`)
})
