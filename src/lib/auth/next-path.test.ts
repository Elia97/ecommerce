import { describe, expect, it } from 'vitest'

import { safeNextPath } from '@/lib/auth/next-path'

const ORIGIN = 'https://example.test'
const FALLBACK = '/'

describe('safeNextPath', () => {
  it('keeps an internal path, with its query and its fragment', () => {
    expect(safeNextPath('/prodotti?pagina=2#griglia', ORIGIN, FALLBACK)).toBe('/prodotti?pagina=2#griglia')
  })

  it('normalises an internal path the way the browser would read it', () => {
    expect(safeNextPath('/contatti/../privacy', ORIGIN, FALLBACK)).toBe('/privacy')
  })

  it.each([
    ['an absolute URL to another host', 'https://evil.example/'],
    ['an absolute URL to the same host', 'https://example.test/privacy'],
    ['a protocol-relative URL', '//evil.example'],
    ['a backslash the URL parser reads as a slash', '/\\evil.example'],
    ['a tab the URL parser strips', '/\t/evil.example'],
    ['a javascript: URL', 'javascript:alert(1)'],
    ['an encoded protocol-relative URL', '%2F%2Fevil.example'],
    ['a dot segment that normalises into a protocol-relative URL', '/.//evil.example'],
    ['a parent segment that normalises into a protocol-relative URL', '/a/..//evil.example'],
    ['an encoded dot segment', '/%2e//evil.example'],
    ['a dot segment before a backslash', '/./\\evil.example'],
    ['a host the URL parser rejects', '/\\['],
    ['an empty value', ''],
    ['a missing value', null],
  ])('falls back on %s', (_case, next) => {
    expect(safeNextPath(next, ORIGIN, FALLBACK)).toBe(FALLBACK)
  })
})
