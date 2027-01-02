import { describe, expect, test } from 'bun:test'
import { findComplexFunctions } from '../scripts/guards/ast-complexity'
import { findBoundaryViolations } from '../scripts/guards/boundaries'
import { findComments, historyComments, sectionComments, stripCodeComments } from '../scripts/guards/comments'
import { findDeadPaths } from '../scripts/guards/dead-paths'
import { findMissingDocScripts } from '../scripts/guards/doc-scripts'
import { findRegressions, measure, tighten, type Ratchet } from '../scripts/guards/ratchet'
import type { RepoFiles } from '../scripts/guards/repo-files'
import { findLongSkills, findSkillViolations } from '../scripts/guards/skills'
import { findTestHygieneViolations, measureLargeTests } from '../scripts/guards/test-hygiene'

const filesOf = (entries: Record<string, string>): RepoFiles => new Map(Object.entries(entries))

describe('boundaries guard', () => {
  test('blocks client imports of server-only whereonearth data', () => {
    const files = filesOf({
      'app/games/whereonearth/countries.ts': 'export const COUNTRIES = []\n',
      'app/components/game/WhereOnEarthGame.vue': '<script setup lang="ts">\nimport { COUNTRIES } from \'~/games/whereonearth/countries\'\n</script>\n',
      'server/routes/where.ts': 'import { COUNTRIES } from \'../../app/games/whereonearth/countries\'\n'
    })
    const violations = findBoundaryViolations(files)
    expect(violations).toHaveLength(1)
    expect(violations[0]).toContain('WhereOnEarthGame.vue:2')
    expect(violations[0]).toContain('server-only Where on Earth')
  })

  test('blocks components and pages from importing app/finds/index.ts', () => {
    const files = filesOf({
      'app/finds/index.ts': 'export const PICTURES = []\n',
      'app/components/brand/Bad.vue': '<script setup lang="ts">\nimport { PICTURES } from \'~/finds\'\n</script>\n',
      'app/pages/bad.vue': '<script setup lang="ts">\nimport { PICTURES } from \'~/finds/index\'\n</script>\n',
      'app/finds/load.ts': 'import { PICTURES } from \'./index\'\n'
    })
    const violations = findBoundaryViolations(files)
    expect(violations).toHaveLength(2)
    expect(violations.every(v => v.includes('app/finds/load.ts'))).toBe(true)
  })

  test('enforces socketUrl on client WebSocket and defineRooms on server', () => {
    const files = filesOf({
      'app/composables/bad.ts': 'const ws = new WebSocket(\'ws://localhost/foo\')\n',
      'app/composables/good.ts': 'const ws = new WebSocket(socketUrl(\'/foo\'))\n',
      'app/components/CommentOnly.vue': '<script setup lang="ts">\n// new WebSocket("ws://example")\n</script>\n',
      'server/routes/bad.ts': 'export default defineWebSocketHandler({})\n',
      'server/utils/rooms.ts': 'export const make = () => defineWebSocketHandler({})\n'
    })
    const violations = findBoundaryViolations(files)
    expect(violations).toHaveLength(2)
    expect(violations[0]).toContain('app/composables/bad.ts:1')
    expect(violations[1]).toContain('server/routes/bad.ts:1')
  })

  test('blocks Math.random in deterministic lockstep engines but ignores comments', () => {
    const files = filesOf({
      'app/games/snake/engine.ts': 'export const pick = () => Math.random()\n',
      'app/games/bumpercrop/field.ts': '// Never call Math.random() here\nexport const step = () => 1\n'
    })
    const violations = findBoundaryViolations(files)
    expect(violations).toHaveLength(1)
    expect(violations[0]).toContain('app/games/snake/engine.ts:1')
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

  test('blocks external http image URLs in app/', () => {
    const files = filesOf({
      'app/components/Bad.vue': '<template><img src="https://example.com/a.png"></template>\n',
      'app/components/Good.vue': '<template><img src="/games/snake/card.svg"></template>\n'
    })
    const violations = findBoundaryViolations(files)
    expect(violations).toHaveLength(1)
    expect(violations[0]).toContain('app/components/Bad.vue:1')
  })
})

describe('ast-complexity guard', () => {
  test('flags functions above threshold in ts and vue files', () => {
    const branches = Array.from({ length: 22 }, (_, i) => `if (x === ${i}) return ${i}`).join('\n')
    const tsCode = `export function simple(x: number) { return x + 1 }\nexport function complex(x: number) {\n${branches}\nreturn -1\n}\n`
    const tsFindings = findComplexFunctions('app/foo.ts', tsCode, 20)
    expect(tsFindings).toHaveLength(1)
    expect(tsFindings[0]?.name).toBe('complex')
    expect(tsFindings[0]?.cc).toBeGreaterThan(20)

    const vueCode = `<template><div /></template>\n<script setup lang="ts">\nfunction tooMany(x: number) {\n${branches}\nreturn 0\n}\n</script>\n`
    const vueFindings = findComplexFunctions('app/Foo.vue', vueCode, 20)
    expect(vueFindings).toHaveLength(1)
    expect(vueFindings[0]?.name).toBe('tooMany')
    expect(vueFindings[0]?.line).toBe(3)
  })
})

describe('comments guard', () => {
  test('flags section banners and history comments while ignoring directives', () => {
    const files = filesOf({
      'app/sample.ts': [
        '// eslint-disable-next-line no-console',
        '// === Section header',
        'const a = 1',
        '// TODO: clean up later',
        'const url = "https://example.com/a//b"',
        '// Normal why comment'
      ].join('\n')
    })
    expect(sectionComments(files)).toHaveLength(1)
    expect(historyComments(files)).toHaveLength(1)
    expect(findComments('app/sample.ts', files.get('app/sample.ts')!)).toHaveLength(3)
    expect(stripCodeComments('app/sample.ts', files.get('app/sample.ts')!)).toContain('https://example.com/a//b')
  })
})

describe('dead-paths and doc-scripts guards', () => {
  test('flags broken paths, broken anchors, and missing package scripts', () => {
    const files = filesOf({
      'package.json': JSON.stringify({ scripts: { lint: 'eslint .', guards: 'bun scripts/check-guards.ts' } }),
      'AGENTS.md': [
        '# Guide',
        '## Real Heading',
        'See `app/real.ts` and `app/missing.ts` and [broken](README.md#nope).',
        'Run `bun run lint` and `bun run nonexistent`.'
      ].join('\n'),
      'README.md': '# Title\n## Exists\n',
      'app/real.ts': 'export const ok = true\n'
    })
    const tracked = [...files.keys()]
    const dead = findDeadPaths(files, tracked)
    expect(dead.some(v => v.includes('app/missing.ts'))).toBe(true)
    expect(dead.some(v => v.includes('README.md#nope'))).toBe(true)
    expect(dead.some(v => v.includes('app/real.ts'))).toBe(false)

    const scripts = findMissingDocScripts(files)
    expect(scripts).toHaveLength(1)
    expect(scripts[0]).toContain('nonexistent')
  })
})

describe('skills and test-hygiene guards', () => {
  test('validates skill frontmatter, symlinks, and line length', () => {
    const files = filesOf({
      '.agents/skills/good/SKILL.md': '---\nname: good\ndescription: Use when testing skills.\n---\n# Good\n',
      '.agents/skills/bad-name/SKILL.md': '---\nname: wrong\ndescription: short\n---\n# Bad\n',
      '.agents/skills/long/SKILL.md': `---\nname: long\ndescription: Very long skill description.\n---\n${'line\n'.repeat(505)}`
    })
    const tracked = [...files.keys(), '.agents/skills/missing/notes.md', '.claude/skills']
    const violations = findSkillViolations(tracked, files, new Map([['.claude/skills', null]]))
    expect(violations.some(v => v.includes('missing has no SKILL.md'))).toBe(true)
    expect(violations.some(v => v.includes('must match folder "bad-name"'))).toBe(true)
    expect(violations.some(v => v.includes('broken skill symlink'))).toBe(true)
    expect(findLongSkills(files)).toHaveLength(1)
  })

  test('flags snapshots, waitForTimeout, and large test files', () => {
    const snapCall = 'expect(x).toMatch' + 'Snapshot()'
    const sleepCall = 'await page.waitFor' + 'Timeout(500)'
    const files = filesOf({
      'tests/bad.test.ts': `${snapCall}\n${sleepCall}\n${'const a = 1\n'.repeat(1005)}`
    })
    const violations = findTestHygieneViolations(['tests/bad.test.ts', 'tests/foo.snap'], files)
    expect(violations).toHaveLength(3)
    expect(measureLargeTests(files)['tests/bad.test.ts']).toBeGreaterThan(1000)
  })
})

describe('ratchet guard', () => {
  test('blocks regressions and tightens downward only', () => {
    const baseFiles = filesOf({
      'app/big.ts': 'export const x = 1\n'.repeat(520)
    })
    const initial = tighten(measure(baseFiles))
    expect(initial.filesOverLimit['app/big.ts']).toBe(520)

    const grownFiles = filesOf({
      'app/big.ts': 'export const x = 1\n'.repeat(525),
      'app/new-big.ts': 'export const y = 1\n'.repeat(510)
    })
    const regressions = findRegressions(measure(grownFiles), initial)
    expect(regressions.some(v => v.includes('app/big.ts grew to 525 lines, was 520'))).toBe(true)
    expect(regressions.some(v => v.includes('app/new-big.ts is 510 lines'))).toBe(true)

    const shrunkFiles = filesOf({
      'app/big.ts': 'export const x = 1\n'.repeat(505)
    })
    const tightened: Ratchet = tighten(measure(shrunkFiles), initial)
    expect(tightened.filesOverLimit['app/big.ts']).toBe(505)
  })
})
