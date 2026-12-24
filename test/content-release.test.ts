import { describe, expect, it } from 'vitest'

import { assessContentRelease } from '../scripts/content-release'

const released = {
  hasPanel: true,
  lastTag: 'v1.2.0',
  hiddenTypes: ['docs', 'chore', 'ci', 'test', 'build', 'style'],
}
const code = ['src/components/homepage/hero.astro']
const content = {
  sha: 'c0c0c0c',
  subject: 'fix(content): team photo (#40)',
  files: ['src/content/homepage/team.yml', 'src/content/homepage/en/team.yml', 'src/content/blog/first-post.md'],
}
const silent = { autoMerge: false, blockers: [] }

describe('assessContentRelease', () => {
  it('unisce una release di soli contenuti', () => {
    const commits = [content, { ...content, sha: 'a1a1a1a', subject: 'fix(content): hero text (#41)' }]
    expect(assessContentRelease({ ...released, commits })).toEqual({ autoMerge: true, blockers: [] })
  })

  it.each([
    'chore(deps): bump astro (#41)',
    'docs: release guide (#41)',
    'ci: cache pnpm (#41)',
    'test(forms): empty email (#41)',
    'build: node 24 (#41)',
    'style: line breaks (#41)',
  ])('unisce i contenuti accanto a «%s»', (subject) => {
    const commits = [{ sha: 'a1a1a1a', subject, files: code }, content]
    expect(assessContentRelease({ ...released, commits })).toEqual({ autoMerge: true, blockers: [] })
  })

  it.each([
    'feat(ui): new section (#41)',
    'feat(content): new collection (#41)',
    'fix(ui): button focus (#41)',
    'fix: button focus (#41)',
    'fix(contents): hero text (#41)',
    'fix(content)!: hero text (#41)',
    'refactor(seo): one builder (#41)',
    'perf: smaller images (#41)',
    'revert: hero text (#41)',
    'chore!: node 24 (#41)',
    'chore(deps)!: astro 8 (#41)',
    'Update README.md',
    'Revert "fix(content): hero text (#41)"',
  ])('si ferma e nomina «%s» fra i contenuti', (subject) => {
    const blocker = { sha: 'a1a1a1a', subject }
    const commits = [
      { sha: 'b2b2b2b', subject: 'chore(deps): bump astro (#42)', files: ['package.json'] },
      { ...blocker, files: content.files },
      content,
    ]
    expect(assessContentRelease({ ...released, commits })).toEqual({ autoMerge: false, blockers: [blocker] })
  })

  it.each([
    ['di solo codice', [{ sha: 'a1a1a1a', subject: 'feat(ui): new section (#41)', files: code }]],
    ['di soli tipi nascosti', [{ sha: 'a1a1a1a', subject: 'chore(deps): bump astro (#41)', files: ['package.json'] }]],
    ['senza commit', []],
  ])('non unisce una release %s, e non ha niente da dire', (_case, commits) => {
    expect(assessContentRelease({ ...released, commits })).toEqual(silent)
  })

  it('lascia a mano la prima release, che non ha un tag prima', () => {
    expect(assessContentRelease({ ...released, lastTag: null, commits: [content] })).toEqual(silent)
  })

  it('lascia a mano la release di un sito senza il pannello', () => {
    expect(assessContentRelease({ ...released, hasPanel: false, commits: [content] })).toEqual(silent)
  })
})

describe('assessContentRelease, i file di un «fix(content)»', () => {
  it.each([
    ['un componente accanto al contenuto', [...content.files, ...code]],
    ['solo un componente', code],
    ['uno schema', ['src/lib/schemas/homepage/hero.ts']],
    ["un'immagine del sito", [...content.files, 'public/team.webp']],
    ['del codice nella cartella dei contenuti', ['src/content/blog/first-post.mdx']],
    ['un file fuori da src/content con lo stesso percorso in coda', ['docs/src/content/homepage/hero.yml']],
    ['nessun file', []],
  ])('si ferma e nomina un «fix(content)» che tocca %s', (_case, files) => {
    const blocker = { sha: 'a1a1a1a', subject: 'fix(content): about without photo (#41)' }
    const held = { autoMerge: false, blockers: [blocker] }
    expect(assessContentRelease({ ...released, commits: [{ ...blocker, files }, content] })).toEqual(held)
    expect(assessContentRelease({ ...released, commits: [{ ...blocker, files }] })).toEqual(held)
  })
})
