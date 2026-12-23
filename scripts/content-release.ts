import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

// [HARD] Il formato che la regola di consegna del metodo (`regole/consegna.md` § I contenuti del cliente) chiama contenuto.
const CONTENT_COMMIT = /^fix\(content\): /

const CONVENTIONAL_COMMIT = /^(\w+)(?:\([^()]+\))?: /

const PANEL_PACKAGE = '@elia97/pannello'

type Commit = { sha: string; subject: string }

type ReleaseState = {
  hasPanel: boolean
  lastTag: string | null
  hiddenTypes: readonly string[]
  commits: readonly Commit[]
}

type ReleaseVerdict = { autoMerge: boolean; blockers: readonly Commit[] }

export function assessContentRelease({ hasPanel, lastTag, hiddenTypes, commits }: ReleaseState): ReleaseVerdict {
  const hasContent = commits.some(({ subject }) => CONTENT_COMMIT.test(subject))
  if (!hasPanel || lastTag === null || !hasContent) return { autoMerge: false, blockers: [] }

  const blockers = commits.filter(({ subject }) => {
    const type = CONVENTIONAL_COMMIT.exec(subject)?.[1]
    return !CONTENT_COMMIT.test(subject) && (type === undefined || !hiddenTypes.includes(type))
  })
  return { autoMerge: blockers.length === 0, blockers }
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

function readCommitsSince(tag: string): Commit[] {
  const lines = git('log', '--format=%h %s', `${tag}..HEAD`).split('\n').filter(Boolean)
  return lines.map((line) => {
    const separator = line.indexOf(' ')
    return { sha: line.slice(0, separator), subject: line.slice(separator + 1) }
  })
}

function readHiddenTypes(): string[] {
  const config = JSON.parse(readFileSync('release-please-config.json', 'utf8')) as {
    packages: { '.': { 'changelog-sections': { type: string; hidden?: boolean }[] } }
  }
  return config.packages['.']['changelog-sections'].filter(({ hidden }) => hidden === true).map(({ type }) => type)
}

function readState(): ReleaseState {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { dependencies?: Record<string, string> }
  const lastTag = findLastTag()
  return {
    hasPanel: PANEL_PACKAGE in (pkg.dependencies ?? {}),
    lastTag,
    hiddenTypes: readHiddenTypes(),
    commits: lastTag === null ? [] : readCommitsSince(lastTag),
  }
}

if (import.meta.main) process.stdout.write(`${JSON.stringify(assessContentRelease(readState()))}\n`)
