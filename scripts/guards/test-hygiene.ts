import { stripCodeComments } from './comments'
import { countLines, lineAt, type RepoFiles } from './repo-files'

export const MAX_TEST_LINES = 1000
export const TEST_CODE_RE = /\.(?:ts|tsx|js|jsx|mjs)$/
const SNAPSHOT_MATCHER_RE = /\btoMatch(?:Inline)?Snapshot\s*\(/g
const WAIT_TIMEOUT_RE = /\.waitForTimeout\s*\(/g

export function findTestHygieneViolations(tracked: readonly string[], files: RepoFiles): string[] {
  const violations: string[] = []

  for (const path of tracked) {
    if (path.startsWith('tests/') && path.endsWith('.snap')) {
      violations.push(`${path}:1 snapshot files are not allowed; assert stable fields instead.`)
    }
  }

  for (const [path, text] of files) {
    if (!path.startsWith('tests/') || !TEST_CODE_RE.test(path)) continue
    const stripped = stripCodeComments(path, text)
    for (const match of stripped.matchAll(SNAPSHOT_MATCHER_RE)) {
      violations.push(`${path}:${lineAt(stripped, match.index ?? 0)} snapshot matchers are not allowed; assert stable fields instead.`)
    }
    for (const match of stripped.matchAll(WAIT_TIMEOUT_RE)) {
      violations.push(`${path}:${lineAt(stripped, match.index ?? 0)} avoid fixed waitForTimeout sleeps in tests; wait for a state transition.`)
    }
  }

  return violations
}

export function measureLargeTests(files: RepoFiles): Record<string, number> {
  return Object.fromEntries(
    [...files]
      .filter(([path]) => path.startsWith('tests/') && TEST_CODE_RE.test(path))
      .map(([path, text]) => [path, countLines(text)] as const)
      .filter(([, lines]) => lines > MAX_TEST_LINES)
      .sort(([a], [b]) => a.localeCompare(b))
  )
}
