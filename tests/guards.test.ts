import { describe, expect, test } from 'bun:test'
import { findComplexFunctions } from '../scripts/guards/ast-complexity'
import { findBoundaryViolations } from '../scripts/guards/boundaries'
import { findComments, findSuppressionsInFile, historyComments, sectionComments, stripCodeComments } from '../scripts/guards/comments'
import { findDeadPaths } from '../scripts/guards/dead-paths'
import { findMissingDocScripts } from '../scripts/guards/doc-scripts'
import { extractImports, resolveImport } from '../scripts/guards/imports'
import { findRegressions, measure, tighten, type Ratchet } from '../scripts/guards/ratchet'
import type { RepoFiles } from '../scripts/guards/repo-files'
import { findLongSkills, findSkillViolations } from '../scripts/guards/skills'
import { findTestHygieneViolations, measureLargeTests } from '../scripts/guards/test-hygiene'

const filesOf = (entries: Record<string, string>): RepoFiles => new Map(Object.entries(entries))

describe('imports guard helper', () => {
  test('extracts multiline imports, re-exports, dynamic imports, and type-only flags while ignoring comments', () => {
    const code = [
      '// import { FAKE } from \'~/finds\'',
      'import {',
      '  COUNTRIES,',
      '  COUNTRY',
      '} from \'~/games/whereonearth/countries?raw\'',
      'import type { Foo } from \'~~/server/utils/plays\'',
      'import { type Bar } from \'../../server/utils/database\'',
      'export { baz } from \'../finds/\'',
      'const mod = import(\'@/finds/index.js\')',
      'const pg = require(\'postgres\')'
    ].join('\n')
    const refs = extractImports('app/components/Test.ts', code)
    expect(refs).toHaveLength(6)
    expect(refs[0]).toEqual({ source: '~/games/whereonearth/countries?raw', line: 2, isTypeOnly: false })
    expect(refs[1]).toEqual({ source: '~~/server/utils/plays', line: 6, isTypeOnly: true })
    expect(refs[2]).toEqual({ source: '../../server/utils/database', line: 7, isTypeOnly: true })
    expect(refs[3]).toEqual({ source: '../finds/', line: 8, isTypeOnly: false })
    expect(refs[4]).toEqual({ source: '@/finds/index.js', line: 9, isTypeOnly: false })
    expect(refs[5]).toEqual({ source: 'postgres', line: 10, isTypeOnly: false })

    const files = filesOf({
      'app/games/whereonearth/countries.ts': '',
      'app/finds/index.ts': '',
      'server/utils/plays.ts': ''
    })
    expect(resolveImport(files, 'app/components/Test.ts', '~/games/whereonearth/countries.js')).toBe('app/games/whereonearth/countries.ts')
    expect(resolveImport(files, 'app/components/Test.ts', '@/finds/index.js')).toBe('app/finds/index.ts')
    expect(resolveImport(files, 'app/components/Test.ts', '../finds/')).toBe('app/finds/index.ts')
    expect(resolveImport(files, 'app/components/Test.ts', '~~/server/utils/plays')).toBe('server/utils/plays.ts')
  })

  test('handles Vue generic script tags containing >', () => {
    const vue = '<script setup lang="ts" generic="T extends Record<string, number>">\nimport { x } from \'~/finds\'\n</script>\n'
    const refs = extractImports('app/components/Gen.vue', vue)
    expect(refs).toHaveLength(1)
    expect(refs[0]?.line).toBe(2)
  })
})

describe('boundaries guard', () => {
  test('blocks client imports of server-only whereonearth data including multiline and query suffixes', () => {
    const files = filesOf({
      'app/games/whereonearth/countries.ts': 'export const COUNTRIES = []\n',
      'app/games/whereonearth/questions.ts': 'import { COUNTRIES } from \'./countries\'\n',
      'app/components/game/WhereOnEarthGame.vue': '<script setup lang="ts">\nimport {\n  COUNTRIES\n} from \'~/games/whereonearth/countries?raw\'\n</script>\n',
      'server/routes/where.ts': 'import { COUNTRIES } from \'../../app/games/whereonearth/countries\'\n'
    })
    const violations = findBoundaryViolations(files)
    expect(violations).toHaveLength(1)
    expect(violations[0]).toContain('WhereOnEarthGame.vue:2')
    expect(violations[0]).toContain('server-only Where on Earth')
  })

  test('blocks any client code outside app/finds/ from importing app/finds/index.ts', () => {
    const files = filesOf({
      'app/finds/index.ts': 'export const PICTURES = []\n',
      'app/components/brand/Bad.vue': '<script setup lang="ts">\nimport { PICTURES } from \'~/finds\'\n</script>\n',
      'app/composables/bad.ts': 'import { PICTURES } from \'~/finds/\'\n',
      'app/finds/load.ts': 'import { PICTURES } from \'./index\'\n'
    })
    const violations = findBoundaryViolations(files)
    expect(violations).toHaveLength(2)
    expect(violations.every(v => v.includes('app/finds/load.ts'))).toBe(true)
  })

  test('enforces socketUrl on client WebSocket (including template literals and conditionals) and defineRooms on server', () => {
    const files = filesOf({
      'app/composables/bad1.ts': 'const ws = new WebSocket(`ws://localhost/foo`)\n',
      'app/composables/bad2.ts': 'const ws = new WebSocket(cond ? \'ws://evil\' : socketUrl(\'/x\'))\n',
      'app/composables/bad3.ts': 'const ws = new globalThis.WebSocket(\'ws://evil\')\n',
      'app/composables/good.ts': 'const ws = new WebSocket(socketUrl(\'/_night\', code))\n',
      'app/composables/useCopies.ts': 'export const socketUrl = (p: string) => `wss://${location.host}${p}`\n',
      'app/components/CommentOnly.vue': '<script setup lang="ts">\n// new WebSocket("ws://example")\n</script>\n',
      'server/routes/bad.ts': 'export default defineWebSocketHandler({})\n',
      'server/utils/rooms.ts': 'export const make = () => defineWebSocketHandler({})\n'
    })
    const violations = findBoundaryViolations(files)
    expect(violations).toHaveLength(4)
    expect(violations[0]).toContain('bad1.ts:1')
    expect(violations[1]).toContain('bad2.ts:1')
    expect(violations[2]).toContain('bad3.ts:1')
    expect(violations[3]).toContain('server/routes/bad.ts:1')
  })

  test('enforces lockstep determinism: Math.random references, transcendental Math.*, and screen .rnd()', () => {
    const files = filesOf({
      'app/games/snake/engine.ts': 'const rng = Math.random\nconst s = Math.sin(1)\n',
      'app/games/bumpercrop/field.ts': '// Never call Math.random() or Math.sin()\nexport const step = (x: number) => Math.sqrt(x)\n',
      'app/games/mudcrowns/view.ts': 'export const draw = (feud: { rnd: () => number }) => feud.rnd()\n'
    })
    const violations = findBoundaryViolations(files)
    expect(violations).toHaveLength(3)
    expect(violations[0]).toContain('snake/engine.ts:1')
    expect(violations[1]).toContain('snake/engine.ts:2')
    expect(violations[2]).toContain('mudcrowns/view.ts:1')
  })

  test('blocks client runtime imports from server/ and extra postgres connections', () => {
    const files = filesOf({
      'server/utils/plays.ts': 'export type Settled = { ok: boolean }\nexport const settle = () => 1\n',
      'app/composables/badClient.ts': 'import { settle } from \'../../server/utils/plays\'\n',
      'app/composables/goodClient.ts': 'import type { Settled } from \'../../server/utils/plays\'\n',
      'server/utils/database.ts': 'import postgres from \'postgres\'\n',
      'server/utils/goodServer.ts': 'import type { Sql } from \'postgres\'\n',
      'server/utils/badServer.ts': 'import postgres from \'postgres\'\n'
    })
    const violations = findBoundaryViolations(files)
    expect(violations).toHaveLength(2)
    expect(violations[0]).toContain('badClient.ts:1')
    expect(violations[1]).toContain('badServer.ts:1')
  })

  test('blocks cross-game engine/room imports while allowing shared kits', () => {
    const files = filesOf({
      'app/games/snake/engine.ts': 'export const run = () => 1\n',
      'app/games/spud/potato.ts': 'export const potato = () => 1\n',
      'app/games/lunar/flight.ts': 'import { run } from \'../snake/engine\'\n',
      'app/games/peelout/view.ts': 'import { potato } from \'../spud/potato\'\n'
    })
    const violations = findBoundaryViolations(files)
    expect(violations).toHaveLength(1)
    expect(violations[0]).toContain('app/games/lunar/flight.ts:1')
  })

  test('blocks external http image URLs in Vue templates (including after nested <template>) and CSS, ignoring comments', () => {
    const files = filesOf({
      'app/components/Bad.vue': [
        '<!-- <script> -->',
        '<template><template v-if="ok"><span /></template><img src="https://example.com/a.png"></template>',
        '<style src="./extra.css" />',
        '<style>.x { background: url(https://example.com/b.png); }</style>'
      ].join('\n'),
      'app/components/Commented.vue': '<template><!-- <img src="https://example.com/a.png"> --></template>\n<style>/* url(https://example.com/b.png) */</style>\n',
      'app/assets/css/bad.css': '.a { background: url("https://example.com/c.png"); }\n'
    })
    const violations = findBoundaryViolations(files)
    expect(violations).toHaveLength(3)
  })
})

describe('ast-complexity guard', () => {
  test('flags functions above threshold including concise arrow bodies and Vue scripts, without inflating outer CC', () => {
    const branches = Array.from({ length: 22 }, (_, i) => `if (x === ${i}) return ${i}`).join('\n')
    const tsCode = [
      'export const concise = (a: number, b: number) => a > 0 && b > 0 ? a : b',
      'export const curried = (cfg: number) => (x: number) => {',
      branches,
      'return cfg + x }'
    ].join('\n')
    expect(findComplexFunctions('app/foo.ts', tsCode, 2)).toHaveLength(2)
    const over20 = findComplexFunctions('app/foo.ts', tsCode, 20)
    expect(over20).toHaveLength(1)
    expect(over20[0]?.name).toBe('<anonymous>')

    const vueCode = `<template><div /></template>\n<script setup lang="ts" generic="T extends A<B>">\nfunction tooMany(x: number) {\n${branches}\nreturn 0\n}\n</script>\n`
    const vueFindings = findComplexFunctions('app/Foo.vue', vueCode, 20)
    expect(vueFindings).toHaveLength(1)
    expect(vueFindings[0]?.name).toBe('tooMany')
    expect(vueFindings[0]?.line).toBe(3)
  })
})

describe('comments guard', () => {
  test('lexes template literals, regexes, merged banners, and suppressions accurately', () => {
    const files = filesOf({
      'app/sample.ts': [
        '// eslint-disable-next-line no-console',
        '// Title line',
        '// === Section header',
        'const wsUrl = `${proto}://${host}/ws`',
        'const rx = /https?:\\/\\//',
        'const msg = "never use @ts-ignore in strings"',
        '// TODO: clean up later',
        'const x = 1',
        'function trailing() { return 1\n// TODO: before close brace\n}',
        'function empty() { /* === banner inside empty */ }',
        '// Normal why comment'
      ].join('\n')
    })
    expect(sectionComments(files)).toHaveLength(2)
    expect(historyComments(files)).toHaveLength(2)
    expect(findSuppressionsInFile('app/sample.ts', files.get('app/sample.ts')!)).toHaveLength(1)
    expect(findComments('app/sample.ts', files.get('app/sample.ts')!)).toHaveLength(5)
    const stripped = stripCodeComments('app/sample.ts', files.get('app/sample.ts')!)
    expect(stripped).toContain('`${proto}://${host}/ws`')
    expect(stripped).toContain('/https?:\\/\\//')
  })
})

describe('dead-paths and doc-scripts guards', () => {
  test('flags broken paths, broken anchors (once), duplicate headings, nested fences, and missing scripts', () => {
    const files = filesOf({
      'package.json': JSON.stringify({ scripts: { lint: 'eslint .', guards: 'bun scripts/check-guards.ts' } }),
      'AGENTS.md': [
        '# Guide',
        '## Repeat',
        '## Repeat',
        'See `app/real.ts`, `app/missing.ts`, [gone](missing.md#x), [bad](README.md#nope), [self](#repeat-1), [badself](#ghost).',
        'Run `bun run lint`, `bun run --watch nope`, `bun run [script]`, and `bun run scripts/foo.ts`.',
        '````md',
        '```',
        'fake `app/inside-nested-fence.ts`',
        '```',
        '````'
      ].join('\n'),
      'README.md': '# Title\n## Exists\n',
      'app/real.ts': 'export const ok = true\n'
    })
    const tracked = [...files.keys()]
    const dead = findDeadPaths(files, tracked)
    expect(dead.filter(v => v.includes('missing.md'))).toHaveLength(1)
    expect(dead.some(v => v.includes('app/missing.ts'))).toBe(true)
    expect(dead.some(v => v.includes('README.md#nope'))).toBe(true)
    expect(dead.some(v => v.includes('#ghost'))).toBe(true)
    expect(dead.some(v => v.includes('#repeat-1'))).toBe(false)
    expect(dead.some(v => v.includes('inside-nested-fence'))).toBe(false)

    const scripts = findMissingDocScripts(files)
    expect(scripts).toHaveLength(1)
    expect(scripts[0]).toContain('nope')
  })
})

describe('skills and test-hygiene guards', () => {
  test('validates CRLF, quoted names, folded descriptions, symlinks, and line length', () => {
    const files = filesOf({
      '.agents/skills/good/SKILL.md': '---\r\nname: "good"\r\ndescription: >\r\n  Use when testing folded YAML descriptions.\r\n---\r\n# Good\r\n',
      '.agents/skills/bad-name/SKILL.md': '---\nname: wrong\ndescription: short\n---\n# Bad\n',
      '.agents/skills/long/SKILL.md': `---\nname: long\ndescription: Very long skill description.\n---\n${'line\n'.repeat(505)}`
    })
    const tracked = [...files.keys(), '.agents/skills/missing/notes.md', '.claude/skills']
    const violations = findSkillViolations(tracked, files, new Map([['.claude/skills', null]]))
    expect(violations.some(v => v.includes('good'))).toBe(false)
    expect(violations.some(v => v.includes('missing has no SKILL.md'))).toBe(true)
    expect(violations.some(v => v.includes('must match folder "bad-name"'))).toBe(true)
    expect(violations.some(v => v.includes('broken skill symlink'))).toBe(true)
    expect(findLongSkills(files)).toHaveLength(1)
  })

  test('flags snapshots, waitForTimeout, and large test files while ignoring comments', () => {
    const snapCall = 'expect(x).toMatch' + 'Snapshot()'
    const sleepCall = 'await page.waitFor' + 'Timeout(500)'
    const files = filesOf({
      'tests/bad.test.ts': `// ${sleepCall}\n${snapCall}\n${sleepCall}\n${'const a = 1\n'.repeat(1005)}`,
      'tests/notes.md': `${sleepCall}\n`
    })
    const violations = findTestHygieneViolations(['tests/bad.test.ts', 'tests/notes.md', 'tests/foo.snap'], files)
    expect(violations).toHaveLength(3)
    expect(violations.some(v => v.includes('tests/bad.test.ts:2'))).toBe(true)
    expect(violations.some(v => v.includes('tests/bad.test.ts:3'))).toBe(true)
    expect(measureLargeTests(files)['tests/bad.test.ts']).toBeGreaterThan(1000)
  })
})

describe('ratchet guard', () => {
  test('blocks count/file/test regressions and tightens downward only', () => {
    const baseFiles = filesOf({
      'app/big.ts': 'export const x = 1\n'.repeat(520),
      'tests/big.test.ts': 'const t = 1\n'.repeat(1010)
    })
    const initial = tighten(measure(baseFiles))
    expect(initial.filesOverLimit['app/big.ts']).toBe(520)
    expect(initial.testsOverLimit['tests/big.test.ts']).toBe(1010)

    const regressed = filesOf({
      'app/big.ts': '// TODO: regress\n' + 'export const x = 1\n'.repeat(525),
      'app/new-big.ts': 'export const y = 1\n'.repeat(510),
      'tests/big.test.ts': 'const t = 1\n'.repeat(1020)
    })
    const regressions = findRegressions(measure(regressed), initial, new Set(['app/big.ts']))
    expect(regressions.some(v => v.includes('TODO/FIXME'))).toBe(true)
    expect(regressions.some(v => v.includes('app/big.ts grew to 526 lines, was 520'))).toBe(true)
    expect(regressions.some(v => v.includes('app/new-big.ts is 510 lines'))).toBe(true)
    expect(regressions.some(v => v.includes('tests/big.test.ts grew to 1020 lines, was 1010'))).toBe(true)

    const shrunk = filesOf({
      'app/big.ts': 'export const x = 1\n'.repeat(505),
      'app/extra.ts': 'export const z = 1\n'.repeat(515)
    })
    const tightened: Ratchet = tighten(measure(shrunk), initial)
    expect(tightened.filesOverLimit['app/big.ts']).toBe(505)
    expect(tightened.filesOverLimit['app/extra.ts']).toBeUndefined()
    expect(tightened.testsOverLimit['tests/big.test.ts']).toBeUndefined()
  })
})
