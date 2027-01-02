import { describe, expect, test } from 'bun:test'
import { checkSingleFile, type HookCheckContext } from '../scripts/check-hook'
import type { Ratchet } from '../scripts/guards/ratchet'
import { findSecretsInText, isForbiddenSecretFile } from '../scripts/guards/secrets'

const EMPTY_RATCHET: Ratchet = {
  counts: { complexFunctions: 0, suppressions: 0, sectionComments: 0, historyComments: 0, longSkills: 0 },
  filesOverLimit: { 'app/grandfathered.ts': 550 },
  testsOverLimit: { 'tests/grandfathered.test.ts': 1100 }
}

const makeCtx = (paths: string[] = []): HookCheckContext => ({
  knownPaths: new Set(paths),
  ratchet: EMPTY_RATCHET
})

describe('secrets guard', () => {
  test('flags private keys, provider tokens, remote postgres credentials, and tracked .env files', () => {
    const pem = '-----BEGIN ' + 'PRIVATE KEY-----\nabc\n'
    const aws = 'AKIA' + 'IOSFODNN7EXAMPLE'
    const gh = 'ghp_' + 'a'.repeat(36)
    const ant = 'sk-ant-' + 'api03-' + 'a'.repeat(24)
    const stripe = 'sk_live_' + 'A'.repeat(24)
    const remoteDb = 'postgres://' + 'admin:s3cr3t@prod.example.com:5432/app'

    expect(findSecretsInText('app/a.ts', pem).map(f => f.rule)).toContain('private-key')
    expect(findSecretsInText('app/a.ts', aws).map(f => f.rule)).toContain('aws-access-key')
    expect(findSecretsInText('app/a.ts', gh).map(f => f.rule)).toContain('github-token')
    expect(findSecretsInText('app/a.ts', ant).map(f => f.rule)).toContain('anthropic-key')
    expect(findSecretsInText('app/a.ts', stripe).map(f => f.rule)).toContain('stripe-key')
    expect(findSecretsInText('app/a.ts', remoteDb).map(f => f.rule)).toContain('remote-db-credential')

    expect(isForbiddenSecretFile('.env')).toBe(true)
    expect(isForbiddenSecretFile('.env.local')).toBe(true)
    expect(isForbiddenSecretFile('.env.production')).toBe(true)
    expect(isForbiddenSecretFile('.env.example')).toBe(false)
    expect(isForbiddenSecretFile('.env.sample')).toBe(false)
  })

  test('allows local dev/CI postgres URLs and normal source code', () => {
    const localDb = [
      'DATABASE_URL: postgres://vibegames:vibegames@127.0.0.1:5432/vibegames',
      'const local = "postgresql://user:pass@localhost:5432/dev"',
      'const template = "postgres://user:${DB_PASS}@prod.example.com/db"'
    ].join('\n')
    expect(findSecretsInText('.github/workflows/ci.yml', localDb)).toHaveLength(0)
  })
})

describe('single-file hook check', () => {
  test('catches boundary, secret, size-ratchet, history-comment, and test-hygiene violations quickly', () => {
    const ctx = makeCtx(['app/finds/index.ts'])

    const badClient = [
      'import { PICTURES } from \'~/finds\'',
      'const ws = new WebSocket(\'ws://localhost/bad\')',
      '// TODO: remove later'
    ].join('\n')
    const clientHits = checkSingleFile('app/components/Bad.vue', `<script setup lang="ts">\n${badClient}\n</script>\n`, ctx)
    expect(clientHits.some(v => v.includes('app/finds/load.ts'))).toBe(true)
    expect(clientHits.some(v => v.includes('socketUrl'))).toBe(true)
    expect(clientHits.some(v => v.includes('TODO'))).toBe(true)

    expect(checkSingleFile('app/grandfathered.ts', 'export const a = 1\n'.repeat(550), ctx)).toHaveLength(0)
    expect(checkSingleFile('app/grandfathered.ts', 'export const a = 1\n'.repeat(551), ctx)).toHaveLength(1)
    expect(checkSingleFile('app/brand-new.ts', 'export const a = 1\n'.repeat(505), ctx)).toHaveLength(1)
    expect(checkSingleFile('app/clean.ts', 'export const ok = true\n', ctx)).toHaveLength(0)

    const waitCall = 'await page.waitFor' + 'Timeout(250)'
    expect(checkSingleFile('tests/bad.test.ts', `${waitCall}\n`, ctx)).toHaveLength(1)
    expect(checkSingleFile('.env.local', 'FOO=bar\n', ctx)).toHaveLength(1)
  })
})
