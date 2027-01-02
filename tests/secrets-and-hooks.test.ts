import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { describe, expect, test } from 'bun:test'
import { checkDiffRegressions, checkSingleFile, type HookCheckContext } from '../scripts/check-hook'
import type { Ratchet } from '../scripts/guards/ratchet'
import { findSecretsInText, isForbiddenSecretFile, isScannablePath } from '../scripts/guards/secrets'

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
  test('flags private keys (including encrypted), all provider tokens, remote postgres credentials, and .env files', () => {
    const samples: Array<[string, string]> = [
      ['private-key', '-----BEGIN ' + 'PRIVATE KEY-----\nabc\n'],
      ['private-key', '-----BEGIN ' + 'ENCRYPTED PRIVATE KEY-----\nabc\n'],
      ['aws-access-key', 'AKIA' + 'IOSFODNN7EXAMPLE'],
      ['github-token', 'ghp_' + 'a'.repeat(36)],
      ['github-token', 'github_pat_' + 'a'.repeat(24)],
      ['anthropic-key', 'sk-ant-' + 'api03-' + 'a'.repeat(24)],
      ['openai-key', 'sk-proj-' + 'a'.repeat(24)],
      ['stripe-key', 'sk_live_' + 'A'.repeat(24)],
      ['stripe-key', 'rk_test_' + 'B'.repeat(24)],
      ['slack-token', 'xoxb-' + '1234567890-abcdef'],
      ['npm-token', 'npm_' + 'A'.repeat(36)],
      ['google-api-key', 'AIza' + 'A'.repeat(35)],
      ['remote-db-credential', 'postgres://' + 'admin:s3cr3t@prod.example.com:5432/app']
    ]
    for (const [rule, sample] of samples) {
      expect(findSecretsInText('app/a.ts', sample).map(f => f.rule)).toContain(rule)
    }

    expect(isForbiddenSecretFile('.env')).toBe(true)
    expect(isForbiddenSecretFile('.ENV')).toBe(true)
    expect(isForbiddenSecretFile('sub/.env.local')).toBe(true)
    expect(isForbiddenSecretFile('.env.production')).toBe(true)
    expect(isForbiddenSecretFile('.env.example')).toBe(false)
    expect(isForbiddenSecretFile('.env.sample')).toBe(false)
    expect(isForbiddenSecretFile('.env.template')).toBe(false)
  })

  test('scans .pem/.key/.npmrc/extensionless files and skips binary extensions', () => {
    expect(isScannablePath('certs/server.pem')).toBe(true)
    expect(isScannablePath('id_rsa')).toBe(true)
    expect(isScannablePath('.npmrc')).toBe(true)
    expect(isScannablePath('infra/prod.tfvars')).toBe(true)
    expect(isScannablePath('.githooks/pre-commit')).toBe(true)
    expect(isScannablePath('public/games/snake/og.png')).toBe(false)
    expect(isScannablePath('app/games/liquidwar/engine.wasm')).toBe(false)
  })

  test('allows local dev/CI postgres URLs including backticks and template placeholders', () => {
    const localDb = [
      'DATABASE_URL: postgres://vibegames:vibegames@127.0.0.1:5432/vibegames',
      'const local = "postgresql://user:pass@localhost:5432/dev"',
      'const backtick = `postgres://user:pass@localhost`',
      'const template = "postgres://user:${DB_PASS}@prod.example.com/db"'
    ].join('\n')
    expect(findSecretsInText('.github/workflows/ci.yml', localDb)).toHaveLength(0)
  })
})

describe('single-file hook and diff regressions', () => {
  test('catches boundary, secret, size-ratchet, history-comment, skill, forbidden-path, and test-hygiene violations', () => {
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
    expect(checkSingleFile('tmp/debug.log', 'hello\n', ctx)).toHaveLength(1)
    expect(checkSingleFile('backup.sql.gz', null, ctx)).toHaveLength(1)
    expect(checkSingleFile('tests/foo.snap', null, ctx)).toHaveLength(1)
    expect(checkSingleFile('.env.local', null, ctx)).toHaveLength(1)

    const waitCall = 'await page.waitFor' + 'Timeout(250)'
    expect(checkSingleFile('tests/bad.test.ts', `${waitCall}\n`, ctx)).toHaveLength(1)
    expect(checkSingleFile('tests/grandfathered.test.ts', 'const a = 1\n'.repeat(1100), ctx)).toHaveLength(0)
    expect(checkSingleFile('tests/grandfathered.test.ts', 'const a = 1\n'.repeat(1101), ctx)).toHaveLength(1)
    expect(checkSingleFile('tests/fixture.json', '{}\n'.repeat(1200), ctx)).toHaveLength(0)
    expect(checkSingleFile('.env.local', 'FOO=bar\n', ctx)).toHaveLength(1)

    const longSkill = `---\nname: demo\ndescription: Use when testing long skills.\n---\n${'line\n'.repeat(505)}`
    expect(checkSingleFile('.agents/skills/demo/SKILL.md', longSkill, ctx)).toHaveLength(1)
  })

  test('catches newly added banners, suppressions, and complex functions while allowing grandfathered counts', () => {
    const branches = Array.from({ length: 22 }, (_, i) => `if (x === ${i}) return ${i}`).join('\n')
    const before = '// === Existing banner\n// @ts-expect-error existing\nexport const x = 1\n'
    const unchanged = before + 'export const y = 2\n'
    expect(checkDiffRegressions('app/foo.ts', unchanged, before)).toHaveLength(0)

    const regressed = `${before}// === New banner\n// @ts-ignore new\nexport function complex(x: number) {\n${branches}\nreturn -1\n}\n`
    const hits = checkDiffRegressions('app/foo.ts', regressed, before)
    expect(hits).toHaveLength(3)
    expect(hits.some(v => v.includes('section banner'))).toBe(true)
    expect(hits.some(v => v.includes('suppression'))).toBe(true)
    expect(hits.some(v => v.includes('complex function'))).toBe(true)
  })

  test('claude-hook CLI ignores malformed JSON and outside-repo paths cleanly', () => {
    const hookScript = resolve(import.meta.dir, '../scripts/check-hook.ts')
    const badJson = spawnSync('bun', [hookScript, '--claude-hook'], { input: '{not-json', encoding: 'utf8' })
    expect(badJson.status).toBe(0)

    const outside = spawnSync('bun', [hookScript, '--claude-hook'], {
      input: JSON.stringify({ tool_input: { file_path: '/etc/hosts' } }),
      encoding: 'utf8'
    })
    expect(outside.status).toBe(0)
  })
})
