import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

// [HARD] Il formato che la regola di consegna del metodo (`regole/consegna.md` § I contenuti del cliente) chiama contenuto.
const CONTENT_COMMIT = /^fix\(content\): /

// I soli file che `@elia97/pannello` scrive: le foto vanno su Cloudinary, mai nel repository.
const CONTENT_FILE = /^src\/content\/.+\.(?:yml|md)$/

const CONVENTIONAL_COMMIT = /^(\w+)(?:\([^()]+\))?: /

const PANEL_PACKAGE = '@elia97/pannello'

type Commit = { sha: string; subject: string }

type ReleaseCommit = Commit & { files: readonly string[] }

type ReleaseState = {
  hasPanel: boolean
  lastTag: string | null
  hiddenTypes: readonly string[]
  commits: readonly ReleaseCommit[]
}

type ReleaseVerdict = { autoMerge: boolean; blockers: readonly Commit[] }

function holdsRelease({ subject, files }: ReleaseCommit, hiddenTypes: readonly string[]): boolean {
  if (CONTENT_COMMIT.test(subject)) return files.length === 0 || !files.every((file) => CONTENT_FILE.test(file))
  const type = CONVENTIONAL_COMMIT.exec(subject)?.[1]
  return type === undefined || !hiddenTypes.includes(type)
}

export function assessContentRelease({ hasPanel, lastTag, hiddenTypes, commits }: ReleaseState): ReleaseVerdict {
  const hasContent = commits.some(({ subject }) => CONTENT_COMMIT.test(subject))
  if (!hasPanel || lastTag === null || !hasContent) return { autoMerge: false, blockers: [] }

  const blockers = commits
    .filter((commit) => holdsRelease(commit, hiddenTypes))
    .map(({ sha, subject }) => ({ sha, subject }))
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

function readCommitsSince(tag: string): ReleaseCommit[] {
  // Senza --no-renames git nomina solo la destinazione di un file spostato, e quotePath cita quelli con gli accenti.
  const log = git(
    '-c',
    'core.quotePath=false',
    'log',
    '--no-renames',
    '--name-only',
    '--format=%x00%h %s',
    `${tag}..HEAD`,
  )
  const records = log.split('\0').filter(Boolean)
  return records.map((record) => {
    const [header = '', ...files] = record.split('\n').filter(Boolean)
    const separator = header.indexOf(' ')
    return { sha: header.slice(0, separator), subject: header.slice(separator + 1), files }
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
