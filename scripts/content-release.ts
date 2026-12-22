import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

// [HARD] Il formato che la regola di consegna del metodo (`regole/consegna.md` § I contenuti del cliente) chiama contenuto.
const CONTENT_COMMIT = /^fix\(content\): /

const PANEL_PACKAGE = '@elia97/pannello'

type ReleaseState = {
  hasPanel: boolean
  lastTag: string | null
  subjects: readonly string[]
}

export function isContentOnlyRelease({ hasPanel, lastTag, subjects }: ReleaseState): boolean {
  return (
    hasPanel && lastTag !== null && subjects.length > 0 && subjects.every((subject) => CONTENT_COMMIT.test(subject))
  )
}

function git(...args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
}

function findLastTag(): string | null {
  try {
    return git('describe', '--tags', '--abbrev=0', '--match', 'v*')
  } catch {
    return null
  }
}

function readState(): ReleaseState {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { dependencies?: Record<string, string> }
  const lastTag = findLastTag()
  const subjects = lastTag === null ? [] : git('log', '--format=%s', `${lastTag}..HEAD`).split('\n').filter(Boolean)
  return { hasPanel: PANEL_PACKAGE in (pkg.dependencies ?? {}), lastTag, subjects }
}

if (import.meta.main) process.stdout.write(`${isContentOnlyRelease(readState())}\n`)
