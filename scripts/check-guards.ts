import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { findBoundaryViolations } from './guards/boundaries'
import { findDeadPaths } from './guards/dead-paths'
import { findMissingDocScripts } from './guards/doc-scripts'
import { findRegressions, measure, tighten, type Ratchet } from './guards/ratchet'
import { findRepoSymlinks, listRepoPaths, loadRepoFiles, REPO_ROOT } from './guards/repo-files'
import { findSkillViolations } from './guards/skills'
import { findTestHygieneViolations } from './guards/test-hygiene'

const RATCHET_PATH = resolve(REPO_ROOT, 'scripts/guards-ratchet.json')
const FORBIDDEN_TRACKED_RE = /^(?:\.nuxt\/|\.output\/|dist\/|logs\/|tmp\/|.*\.log$|.*\.sql\.gz$)/

function changedRepoFiles(): Set<string> {
  try {
    const out = execFileSync('git', ['status', '--porcelain', '-z'], { cwd: REPO_ROOT, encoding: 'utf8' })
    return new Set(out.split('\0').filter(Boolean).map(entry => entry.slice(3)))
  } catch {
    return new Set()
  }
}

const initMode = process.argv.includes('--init')
const tightenMode = process.argv.includes('--tighten')

if (!existsSync(RATCHET_PATH) && !initMode) {
  process.stderr.write('Guards failed:\n- scripts/guards-ratchet.json is missing. Restore it from git or run `bun run guards -- --init`.\n')
  process.exit(1)
}

const paths = listRepoPaths()
const symlinks = findRepoSymlinks(paths)
const files = loadRepoFiles(paths)
const current = measure(files)
const hasRatchet = existsSync(RATCHET_PATH)
const ratchet = hasRatchet
  ? (JSON.parse(readFileSync(RATCHET_PATH, 'utf8')) as Ratchet)
  : tighten(current)

const violations = [
  ...paths.filter(path => FORBIDDEN_TRACKED_RE.test(path)).map(path => `Build output or temp file tracked in git: ${path}`),
  ...findBoundaryViolations(files),
  ...findDeadPaths(files, paths, symlinks),
  ...findMissingDocScripts(files),
  ...findSkillViolations(paths, files, symlinks),
  ...findTestHygieneViolations(paths, files),
  ...findRegressions(current, ratchet, changedRepoFiles())
]

if (violations.length > 0) {
  process.stderr.write(`Guards failed:\n${violations.map(v => `- ${v}`).join('\n')}\n`)
  process.exit(1)
}

if (tightenMode || (initMode && !hasRatchet)) {
  writeFileSync(RATCHET_PATH, `${JSON.stringify(tighten(current, hasRatchet ? ratchet : undefined), null, 2)}\n`, 'utf8')
  process.stdout.write('Wrote tightened scripts/guards-ratchet.json.\n')
}

process.stdout.write(
  `Guards passed (${files.size} files scanned, ${Object.keys(current.filesOverLimit).length} files > 500 lines, ${current.counts.complexFunctions} complex functions).\n`
)
