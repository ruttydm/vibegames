import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { findComplexFunctions } from './guards/ast-complexity'
import { checkFileBoundaries } from './guards/boundaries'
import { findHistoryCommentsInFile, findSectionCommentsInFile, findSuppressionsInFile, isScannedCode } from './guards/comments'
import { FORBIDDEN_TRACKED_RE, MAX_COMPLEXITY, MAX_FILE_LINES, RATCHET_PATH, type Ratchet } from './guards/ratchet'
import { countLines, isProduction, listRepoPaths, readStagedText, REPO_ROOT } from './guards/repo-files'
import { findSecretsInText, isForbiddenSecretFile } from './guards/secrets'
import { findLongSkills, findSkillViolations } from './guards/skills'
import { findTestHygieneViolations, MAX_TEST_LINES, TEST_CODE_RE } from './guards/test-hygiene'

const MAX_HOOK_BYTES = 4 * 1024 * 1024
const SKILL_MD_RE = /^\.(?:agents|claude)\/skills\/[^/]+\/SKILL\.md$/

export interface HookCheckContext {
  knownPaths: ReadonlySet<string>
  ratchet: Ratchet | null
}

interface StagedEntry {
  path: string
  oldPath: string
  text: string | null
}

function loadRatchet(): Ratchet | null {
  if (!existsSync(RATCHET_PATH)) return null
  return JSON.parse(readFileSync(RATCHET_PATH, 'utf8')) as Ratchet
}

function readLocalText(abs: string): string | null {
  try {
    const st = statSync(abs)
    if (!st.isFile() || st.size > MAX_HOOK_BYTES) return null
    const buf = readFileSync(abs)
    if (buf.includes(0)) return null
    return buf.toString('utf8')
  } catch {
    return null
  }
}

function readHeadText(path: string): string | null {
  try {
    return execFileSync('git', ['show', `HEAD:${path}`], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      maxBuffer: MAX_HOOK_BYTES + 1024,
      stdio: ['ignore', 'pipe', 'ignore']
    })
  } catch {
    return null
  }
}

/** Path-only guards that must run even for binary or >4MB files (e.g. gzipped .sql.gz, .snap, .env). */
export function checkPathOnly(relPath: string): string[] {
  const violations: string[] = []
  if (FORBIDDEN_TRACKED_RE.test(relPath)) {
    violations.push(`Build output or temp file should not be edited/committed: ${relPath}`)
  }
  if (isForbiddenSecretFile(relPath)) {
    violations.push(`${relPath}:1 potential secret (tracked-env-file) — this repo is public.`)
  }
  if (relPath.startsWith('tests/') && relPath.endsWith('.snap')) {
    violations.push(`${relPath}:1 snapshot files are not allowed; assert stable fields instead.`)
  }
  return violations
}

export function checkSingleFile(relPath: string, text: string | null, ctx: HookCheckContext): string[] {
  const violations = checkPathOnly(relPath)
  if (text === null) return violations

  for (const finding of findSecretsInText(relPath, text)) {
    if (finding.rule === 'tracked-env-file') continue
    violations.push(`${finding.file}:${finding.line} potential secret (${finding.rule}) — this repo is public.`)
  }

  if (relPath.startsWith('app/') || relPath.startsWith('server/')) {
    for (const v of checkFileBoundaries(relPath, text, ctx.knownPaths)) {
      violations.push(`${v.file}:${v.line} ${v.message}`)
    }
    if (isProduction(relPath)) {
      const lines = countLines(text)
      const allowed = ctx.ratchet?.filesOverLimit[relPath]
      if (allowed !== undefined && lines > allowed) {
        violations.push(`${relPath} grew to ${lines} lines (ratchet limit ${allowed}). Extract a helper instead of growing a large file.`)
      } else if (allowed === undefined && lines > MAX_FILE_LINES) {
        violations.push(`${relPath} is ${lines} lines (limit ${MAX_FILE_LINES}). Split it into focused modules.`)
      }
    }
    if (isScannedCode(relPath)) {
      for (const hit of findHistoryCommentsInFile(relPath, text)) {
        violations.push(`${hit} — remove TODO/FIXME/HACK/workaround/deprecated comments.`)
      }
    }
  }

  if (relPath.startsWith('tests/')) {
    const fileMap = new Map([[relPath, text]])
    for (const v of findTestHygieneViolations([relPath], fileMap)) {
      if (!v.includes('snapshot files are not allowed')) violations.push(v)
    }
    if (TEST_CODE_RE.test(relPath)) {
      const lines = countLines(text)
      const allowed = ctx.ratchet?.testsOverLimit[relPath]
      if (allowed !== undefined && lines > allowed) {
        violations.push(`${relPath} grew to ${lines} lines (ratchet limit ${allowed}).`)
      } else if (allowed === undefined && lines > MAX_TEST_LINES) {
        violations.push(`${relPath} is ${lines} lines (limit ${MAX_TEST_LINES}). Split scenarios into focused test files.`)
      }
    }
  }

  if (SKILL_MD_RE.test(relPath)) {
    const fileMap = new Map([[relPath, text]])
    violations.push(...findSkillViolations([relPath], fileMap))
    const longHits = findLongSkills(fileMap)
    if (longHits.length > 0) {
      const prev = readHeadText(relPath)
      const wasLong = prev !== null && findLongSkills(new Map([[relPath, prev]])).length > 0
      if (!wasLong) violations.push(...longHits)
    }
  }

  return violations
}

export function checkDiffRegressions(path: string, text: string | null, prevText: string | null, oldPath = path): string[] {
  if (text === null) return []
  const violations: string[] = []
  if (isScannedCode(path)) {
    const nowBanners = findSectionCommentsInFile(path, text)
    const beforeBanners = prevText !== null && isScannedCode(oldPath) ? findSectionCommentsInFile(oldPath, prevText).length : 0
    if (nowBanners.length > beforeBanners) {
      violations.push(`${path} adds section banner comment(s) (// ===, // ---, MARK:): ${nowBanners[0]}`)
    }
  }
  if (isProduction(path)) {
    const nowSupp = findSuppressionsInFile(path, text)
    const beforeSupp = prevText !== null && isProduction(oldPath) ? findSuppressionsInFile(oldPath, prevText).length : 0
    if (nowSupp.length > beforeSupp) {
      violations.push(`${path} adds lint/type suppression(s): ${nowSupp[0]}`)
    }
    const nowComplex = findComplexFunctions(path, text, MAX_COMPLEXITY)
    const beforeComplex = prevText !== null && isProduction(oldPath) ? findComplexFunctions(oldPath, prevText, MAX_COMPLEXITY).length : 0
    if (nowComplex.length > beforeComplex) {
      const worst = nowComplex.sort((a, b) => b.cc - a.cc)[0]!
      violations.push(`${path}:${worst.line} adds complex function ${worst.name} (CC ${worst.cc} > ${MAX_COMPLEXITY}).`)
    }
  }
  return violations
}

function readStagedEntries(): StagedEntry[] {
  const raw = execFileSync('git', ['diff', '--cached', '--name-status', '-z', '-M'], {
    cwd: REPO_ROOT,
    encoding: 'utf8'
  })
  const tokens = raw.split('\0')
  const entries: StagedEntry[] = []
  for (let i = 0; i < tokens.length; i++) {
    const status = tokens[i]
    if (!status) continue
    if (status.startsWith('R') || status.startsWith('C')) {
      const oldPath = tokens[++i]
      const newPath = tokens[++i]
      if (!oldPath || !newPath) continue
      entries.push({ path: newPath, oldPath, text: readStagedText(newPath, MAX_HOOK_BYTES) })
    } else {
      const path = tokens[++i]
      if (!path || status === 'D') continue
      entries.push({ path, oldPath: path, text: readStagedText(path, MAX_HOOK_BYTES) })
    }
  }
  return entries
}

async function runClaudeHook(): Promise<void> {
  const raw = await Bun.stdin.text()
  if (!raw.trim()) return
  let filePath: string | undefined
  try {
    const payload = JSON.parse(raw) as { tool_input?: { file_path?: string } }
    filePath = payload.tool_input?.file_path
  } catch {
    return
  }
  if (!filePath) return
  const abs = resolve(REPO_ROOT, filePath)
  const rel = relative(REPO_ROOT, abs).split('\\').join('/')
  if (rel === '..' || rel.startsWith('../') || !existsSync(abs)) return
  const text = readLocalText(abs)

  const needsKnown = text !== null && (rel.startsWith('app/') || rel.startsWith('server/'))
  const ctx: HookCheckContext = {
    knownPaths: needsKnown ? new Set(listRepoPaths()) : new Set(),
    ratchet: loadRatchet()
  }
  const violations = checkSingleFile(rel, text, ctx)
  if (violations.length > 0) {
    process.stderr.write(`Guard hook warning for ${rel}:\n${violations.map(v => `- ${v}`).join('\n')}\n`)
    process.exit(2)
  }
}

function runStaged(): void {
  const ratchet = loadRatchet()
  if (!ratchet) {
    process.stderr.write('Pre-commit guard failed:\n- scripts/guards-ratchet.json is missing. Restore it from git or run `bun run guards -- --init`.\n')
    process.exit(1)
  }
  const entries = readStagedEntries()
  if (entries.length === 0) return
  const needsKnown = entries.some(({ path, text }) => text !== null && (path.startsWith('app/') || path.startsWith('server/')))
  const ctx: HookCheckContext = {
    knownPaths: needsKnown ? new Set(listRepoPaths()) : new Set(),
    ratchet
  }
  const violations = entries.flatMap(({ path, oldPath, text }) => [
    ...checkSingleFile(path, text, ctx),
    ...checkDiffRegressions(path, text, readHeadText(oldPath), oldPath)
  ])
  if (violations.length > 0) {
    process.stderr.write(`Pre-commit guard failed:\n${violations.map(v => `- ${v}`).join('\n')}\n`)
    process.exit(1)
  }
}

if (import.meta.main) {
  if (process.argv.includes('--claude-hook')) {
    await runClaudeHook()
  } else if (process.argv.includes('--staged')) {
    runStaged()
  } else {
    const targets = process.argv.slice(2).filter(arg => !arg.startsWith('-'))
    const ctx: HookCheckContext = { knownPaths: new Set(listRepoPaths()), ratchet: loadRatchet() }
    const violations: string[] = []
    for (const target of targets) {
      const abs = resolve(REPO_ROOT, target)
      if (!existsSync(abs)) continue
      const rel = relative(REPO_ROOT, abs).split('\\').join('/')
      violations.push(...checkSingleFile(rel, readLocalText(abs), ctx))
    }
    if (violations.length > 0) {
      process.stderr.write(`Hook check failed:\n${violations.map(v => `- ${v}`).join('\n')}\n`)
      process.exit(1)
    }
  }
}
