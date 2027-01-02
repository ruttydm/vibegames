import { countLines, type RepoFiles } from './repo-files'

export const MAX_TEST_LINES = 1000

const SNAPSHOT_MATCHER_RE = /\btoMatch(?:Inline)?Snapshot\s*\(/
const WAIT_TIMEOUT_RE = /\.waitForTimeout\s*\(/

function lineOf(text: string, pattern: RegExp): number {
  const match = pattern.exec(text)
  if (!match) return 1
  return text.slice(0, match.index).split('\n').length
}

export function findTestHygieneViolations(tracked: readonly string[], files: RepoFiles): string[] {
  const violations: string[] = []

  for (const path of tracked) {
    if (path.startsWith('tests/') && path.endsWith('.snap')) {
      violations.push(`${path}:1 snapshot files are not allowed; assert stable fields instead.`)
    }
  }

  for (const [path, text] of files) {
    if (!path.startsWith('tests/')) continue
    if (SNAPSHOT_MATCHER_RE.test(text)) {
      violations.push(`${path}:${lineOf(text, SNAPSHOT_MATCHER_RE)} snapshot matchers are not allowed; assert stable fields instead.`)
    }
    if (WAIT_TIMEOUT_RE.test(text)) {
      violations.push(`${path}:${lineOf(text, WAIT_TIMEOUT_RE)} avoid fixed waitForTimeout sleeps in tests; wait for a state transition.`)
    }
  }

  return violations
}

export function measureLargeTests(files: RepoFiles): Record<string, number> {
  return Object.fromEntries(
    [...files]
      .filter(([path]) => path.startsWith('tests/') && /\.(?:ts|mjs|js)$/.test(path))
      .map(([path, text]) => [path, countLines(text)] as const)
      .filter(([, lines]) => lines > MAX_TEST_LINES)
      .sort(([a], [b]) => a.localeCompare(b))
  )
}
