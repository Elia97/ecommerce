import { describe, expect, it } from 'vitest'

import { isContentOnlyRelease } from '../scripts/content-release'

const released = { hasPanel: true, lastTag: 'v1.2.0' }

describe('isContentOnlyRelease', () => {
  it('accepts a release made only of content fixes', () => {
    const subjects = ['fix(content): hero text (#41)', 'fix(content): team photo (#42)']
    expect(isContentOnlyRelease({ ...released, subjects })).toBe(true)
  })

  it.each([
    ['a breaking content change', 'fix(content)!: hero text (#41)'],
    ['another scope', 'fix(ui): button focus (#41)'],
    ['another type', 'feat(content): new section (#41)'],
    ['a dependency update', 'chore(deps): bump astro (#41)'],
    ['a similar scope', 'fix(contents): hero text (#41)'],
  ])('refuses %s among the commits', (_case, subject) => {
    const subjects = ['fix(content): team photo (#40)', subject]
    expect(isContentOnlyRelease({ ...released, subjects })).toBe(false)
  })

  it('refuses a release with no commits', () => {
    expect(isContentOnlyRelease({ ...released, subjects: [] })).toBe(false)
  })

  it('refuses the first release, which has no tag before it', () => {
    expect(isContentOnlyRelease({ hasPanel: true, lastTag: null, subjects: ['fix(content): hero text (#1)'] })).toBe(
      false,
    )
  })

  it('refuses a site without the content panel', () => {
    expect(isContentOnlyRelease({ ...released, hasPanel: false, subjects: ['fix(content): hero text (#41)'] })).toBe(
      false,
    )
  })
})
