import { resolve } from 'node:path'
import { findComplexFunctions } from './ast-complexity'
import { findSuppressionsInFile, historyComments, sectionComments } from './comments'
import { countLines, isProduction, REPO_ROOT, type RepoFiles } from './repo-files'
import { findLongSkills } from './skills'
import { MAX_TEST_LINES, measureLargeTests } from './test-hygiene'

export const RATCHET_PATH = resolve(REPO_ROOT, 'scripts/guards-ratchet.json')
export const FORBIDDEN_TRACKED_RE = /^(?:\.nuxt\/|\.output\/|dist\/|logs\/|tmp\/|.*\.log$|.*\.sql\.gz$)/
export const MAX_FILE_LINES = 500
export const MAX_COMPLEXITY = 20

export const COUNTS = {
  complexFunctions: {
    label: `Functions with cyclomatic complexity above ${MAX_COMPLEXITY}`,
    fix: 'Split branches into smaller helpers or a lookup table.',
    find: (files: RepoFiles) => [...files]
      .filter(([path]) => isProduction(path))
      .flatMap(([path, text]) => findComplexFunctions(path, text, MAX_COMPLEXITY))
      .map(({ file, line, name, cc }) => `${file}:${line} ${name} (${cc})`)
  },
  suppressions: {
    label: 'Lint and type suppressions in app/ and server/',
    fix: 'Fix the underlying type or rule, or use an audited allowlist in eslint.config.mjs.',
    find: (files: RepoFiles) => [...files]
      .filter(([path]) => isProduction(path))
      .flatMap(([path, text]) => findSuppressionsInFile(path, text))
  },
  sectionComments: {
    label: 'Section banner comments (// ===, // ---, MARK:)',
    fix: 'Delete the banner. If the file needs chapters, split it into modules.',
    find: sectionComments
  },
  historyComments: {
    label: 'TODO/FIXME/HACK/workaround/deprecated comments',
    fix: 'Fix it now or remove the stale note.',
    find: historyComments
  },
  longSkills: {
    label: 'Skills over 500 lines',
    fix: 'Move verbose templates or checklists into references/ beside SKILL.md.',
    find: findLongSkills
  }
} as const

export type CountName = keyof typeof COUNTS

export interface Ratchet {
  counts: Record<CountName, number>
  filesOverLimit: Record<string, number>
  testsOverLimit: Record<string, number>
}

export interface Measurement extends Ratchet {
  places: Record<CountName, string[]>
}

function sorted(entries: Array<[string, number]>): Record<string, number> {
  return Object.fromEntries(entries.sort(([a], [b]) => a.localeCompare(b)))
}

export function measure(files: RepoFiles): Measurement {
  const names = Object.keys(COUNTS) as CountName[]
  const places = Object.fromEntries(names.map(name => [name, COUNTS[name].find(files)])) as Record<CountName, string[]>
  const counts = Object.fromEntries(names.map(name => [name, places[name].length])) as Record<CountName, number>
  const filesOverLimit = sorted(
    [...files]
      .filter(([path]) => isProduction(path))
      .map(([path, text]) => [path, countLines(text)] as [string, number])
      .filter(([, lines]) => lines > MAX_FILE_LINES)
  )
  const testsOverLimit = measureLargeTests(files)
  return { counts, filesOverLimit, testsOverLimit, places }
}

function grown(
  current: Record<string, number>,
  allowed: Record<string, number>,
  message: (key: string, value: number, before: number | undefined) => string
): string[] {
  return Object.entries(current)
    .filter(([key, value]) => value > (allowed[key] ?? 0))
    .map(([key, value]) => message(key, value, allowed[key]))
}

export function findRegressions(current: Measurement, ratchet: Ratchet, changedFiles?: ReadonlySet<string>): string[] {
  const violations: string[] = []
  for (const name of Object.keys(COUNTS) as CountName[]) {
    const allowed = ratchet.counts[name] ?? 0
    if (current.counts[name] <= allowed) continue
    violations.push(`${COUNTS[name].label}: ${current.counts[name]}, was ${allowed}. ${COUNTS[name].fix}`)
    const prioritized = changedFiles?.size
      ? [
          ...current.places[name].filter(place => changedFiles.has(place.split(':')[0]!)),
          ...current.places[name].filter(place => !changedFiles.has(place.split(':')[0]!))
        ]
      : current.places[name]
    violations.push(...prioritized.slice(0, 15).map(place => `  ${place}`))
  }
  violations.push(...grown(current.filesOverLimit, ratchet.filesOverLimit, (file, lines, before) => before === undefined
    ? `${file} is ${lines} lines, over ${MAX_FILE_LINES}. Split it into focused modules.`
    : `${file} grew to ${lines} lines, was ${before}. Extract a helper instead of growing a large file.`))
  violations.push(...grown(current.testsOverLimit, ratchet.testsOverLimit, (file, lines, before) => before === undefined
    ? `${file} is ${lines} lines, over ${MAX_TEST_LINES}. Split scenarios into focused test files.`
    : `${file} grew to ${lines} lines, was ${before}.`))
  return violations
}

export function tighten(current: Measurement, ratchet?: Ratchet): Ratchet {
  const lower = (now: number, before?: number) => Math.min(now, before ?? now)
  const lowerMap = (now: Record<string, number>, before?: Record<string, number>) =>
    Object.fromEntries(
      Object.entries(now)
        .filter(([key]) => !before || key in before)
        .map(([key, value]) => [key, lower(value, before?.[key])])
    )
  return {
    counts: Object.fromEntries(
      (Object.keys(COUNTS) as CountName[]).map(name => [name, lower(current.counts[name], ratchet?.counts[name])])
    ) as Record<CountName, number>,
    filesOverLimit: lowerMap(current.filesOverLimit, ratchet?.filesOverLimit),
    testsOverLimit: lowerMap(current.testsOverLimit, ratchet?.testsOverLimit)
  }
}
