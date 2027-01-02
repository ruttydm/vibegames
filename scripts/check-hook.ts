import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { checkFileBoundaries } from './guards/boundaries'
import { findHistoryCommentsInFile, findSectionCommentsInFile } from './guards/comments'
import { MAX_FILE_LINES, type Ratchet } from './guards/ratchet'
import { countLines, isProduction, listRepoPaths, listStagedPaths, readStagedText, REPO_ROOT } from './guards/repo-files'
import { findSecretsInText } from './guards/secrets'
import { findLongSkills, findSkillViolations } from './guards/skills'
import { findTestHygieneViolations, MAX_TEST_LINES } from './guards/test-hygiene'

const RATCHET_PATH = resolve(REPO_ROOT, 'scripts/guards-ratchet.json')
const FORBIDDEN_TRACKED_RE = /^(?:\.nuxt\/|\.output\/|dist\/|logs\/|tmp\/|.*\.log$|.*\.sql\.gz$)/

export interface HookCheckContext {
  knownPaths: ReadonlySet<string>
  ratchet: Ratchet | null
}

function loadRatchet(): Ratchet | null {
  if (!existsSync(RATCHET_PATH)) return null
  return JSON.parse(readFileSync(RATCHET_PATH, 'utf8')) as Ratchet
}

export function checkSingleFile(relPath: string, text: string, ctx: HookCheckContext): string[] {
  const violations: string[] = []

  if (FORBIDDEN_TRACKED_RE.test(relPath)) {
    violations.push(`Build output or temp file should not be edited/committed: ${relPath}`)
  }

  for (const finding of findSecretsInText(relPath, text)) {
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
      for (const hit of findHistoryCommentsInFile(relPath, text)) {
        violations.push(`${hit} — remove TODO/FIXME/HACK/workaround/deprecated comments.`)
      }
    }
  }

  if (relPath.startsWith('tests/')) {
    const fileMap = new Map([[relPath, text]])
    violations.push(...findTestHygieneViolations([relPath], fileMap))
    const lines = countLines(text)
    const allowed = ctx.ratchet?.testsOverLimit[relPath]
    if (allowed !== undefined && lines > allowed) {
      violations.push(`${relPath} grew to ${lines} lines (ratchet limit ${allowed}).`)
    } else if (allowed === undefined && lines > MAX_TEST_LINES) {
      violations.push(`${relPath} is ${lines} lines (limit ${MAX_TEST_LINES}). Split scenarios into focused test files.`)
    }
  }

  if (/^\.(?:agents|claude)\/skills\/[^/]+\/SKILL\.md$/.test(relPath)) {
    const fileMap = new Map([[relPath, text]])
    violations.push(...findSkillViolations([relPath], fileMap))
    const longHits = findLongSkills(fileMap)
    if (longHits.length > 0 && (ctx.ratchet?.counts.longSkills ?? 0) === 0) {
      violations.push(...longHits)
    }
  }

  return violations
}

function readStagedFiles(): Array<{ path: string, text: string }> {
  const items: Array<{ path: string, text: string }> = []
  for (const path of listStagedPaths()) {
    const text = readStagedText(path, 4 * 1024 * 1024)
    if (text !== null) items.push({ path, text })
  }
  return items
}

function checkNewSectionBannersOnStaged(path: string, text: string): string[] {
  if (!isProduction(path)) return []
  const now = findSectionCommentsInFile(path, text)
  if (now.length === 0) return []
  try {
    const prev = execFileSync('git', ['show', `HEAD:${path}`], { cwd: REPO_ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    const before = findSectionCommentsInFile(path, prev).length
    if (now.length <= before) return []
  } catch {
    // New file: any section banner is a regression.
  }
  return [`${path} adds section banner comment(s) (// ===, // ---, MARK:): ${now[0]}`]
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
  if (rel.startsWith('..') || !existsSync(abs) || !statSync(abs).isFile()) return
  const buf = readFileSync(abs)
  if (buf.includes(0)) return

  const ctx: HookCheckContext = { knownPaths: new Set(listRepoPaths()), ratchet: loadRatchet() }
  const violations = checkSingleFile(rel, buf.toString('utf8'), ctx)
  if (violations.length > 0) {
    process.stderr.write(`Guard hook warning for ${rel}:\n${violations.map(v => `- ${v}`).join('\n')}\n`)
    process.exit(2)
  }
}

function runStaged(): void {
  const items = readStagedFiles()
  if (items.length === 0) return
  const ctx: HookCheckContext = { knownPaths: new Set(listRepoPaths()), ratchet: loadRatchet() }
  const violations = items.flatMap(({ path, text }) => [
    ...checkSingleFile(path, text, ctx),
    ...checkNewSectionBannersOnStaged(path, text)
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
      const rel = relative(REPO_ROOT, abs).split('\\').join('/')
      if (!existsSync(abs) || !statSync(abs).isFile()) continue
      violations.push(...checkSingleFile(rel, readFileSync(abs, 'utf8'), ctx))
    }
    if (violations.length > 0) {
      process.stderr.write(`Hook check failed:\n${violations.map(v => `- ${v}`).join('\n')}\n`)
      process.exit(1)
    }
  }
}
