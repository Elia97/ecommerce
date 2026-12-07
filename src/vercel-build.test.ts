import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const SCRIPT = fileURLToPath(new URL('../scripts/vercel-build.sh', import.meta.url))

let bin: string
let calls: string

beforeEach(() => {
  bin = mkdtempSync(join(tmpdir(), 'vercel-build-'))
  calls = join(bin, 'calls')
  writeFileSync(
    join(bin, 'pnpm'),
    `#!/usr/bin/env bash\necho "$*" >> "${calls}"\n[[ "$*" != "run db:migrate" || -z "\${FAIL_MIGRATE:-}" ]]\n`,
  )
  chmodSync(join(bin, 'pnpm'), 0o755)
})

afterEach(() => {
  rmSync(bin, { recursive: true, force: true })
})

function run(env: Record<string, string>) {
  const { VERCEL_ENV: _, ...inherited } = process.env
  const result = spawnSync('bash', [SCRIPT], {
    env: { ...inherited, ...env, PATH: `${bin}:${process.env['PATH']}` },
  })
  const log = existsSync(calls) ? readFileSync(calls, 'utf8').trim().split('\n') : []
  return { status: result.status, log }
}

describe('scripts/vercel-build.sh', () => {
  it('migrates the preview branch before building', () => {
    expect(run({ VERCEL_ENV: 'preview' })).toEqual({ status: 0, log: ['run db:migrate', 'run build'] })
  })

  it('only builds in production', () => {
    expect(run({ VERCEL_ENV: 'production' })).toEqual({ status: 0, log: ['run build'] })
  })

  it('only builds without VERCEL_ENV', () => {
    expect(run({})).toEqual({ status: 0, log: ['run build'] })
  })

  it('stops before the build when the migration fails', () => {
    const { status, log } = run({ VERCEL_ENV: 'preview', FAIL_MIGRATE: '1' })
    expect(status).not.toBe(0)
    expect(log).toEqual(['run db:migrate'])
  })
})
