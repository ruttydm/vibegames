import { basename } from 'node:path/posix'
import { isDocument, updateFence, type FenceState, type RepoFiles } from './repo-files'

const FILE_OR_PLACEHOLDER_RE = /^[-<$[]|[/.](?:ts|tsx|js|jsx|mjs|cjs|sh)$|\//

function stripShellComment(line: string): string {
  let quote: '"' | '\'' | null = null
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!
    if (quote) {
      if (ch === '\\' && quote === '"' && i + 1 < line.length) i++
      else if (ch === quote) quote = null
    } else if (ch === '"' || ch === '\'') {
      quote = ch
    } else if (ch === '#' && (i === 0 || /\s/.test(line[i - 1]!))) {
      return line.slice(0, i)
    }
  }
  return line
}

function tokenize(part: string): string[] {
  const tokens: string[] = []
  for (const match of part.matchAll(/"([^"]*)"|'([^']*)'|([^\s();&|]+)/g)) {
    tokens.push(match[1] ?? match[2] ?? match[3]!)
  }
  return tokens
}

function parseBunRunScript(tokens: readonly string[], start: number): { script: string, nextIndex: number } | null {
  let sawRun = false
  let i = start
  while (i < tokens.length) {
    const token = tokens[i]!
    if ((token === '--env-file' || token === '--cwd') && i + 1 < tokens.length) {
      i += 2
      continue
    }
    if (token.startsWith('--') || (token.startsWith('-') && token.length <= 3)) {
      i++
      continue
    }
    if (!sawRun) {
      if (token !== 'run') return null
      sawRun = true
      i++
      continue
    }
    const script = token.replace(/[.,:]+$/, '')
    if (!script || FILE_OR_PLACEHOLDER_RE.test(script)) return null
    return { script, nextIndex: i }
  }
  return null
}

function checkCommandLine(
  text: string,
  file: string,
  lineNumber: number,
  scripts: ReadonlySet<string>,
  violations: string[]
): void {
  for (const statement of text.split(/[;|)]/)) {
    for (const part of statement.split('&&')) {
      const tokens = tokenize(part)
      for (let i = 0; i < tokens.length; i++) {
        if (tokens[i] !== 'bun') continue
        const parsed = parseBunRunScript(tokens, i + 1)
        if (!parsed) continue
        i = parsed.nextIndex
        if (!scripts.has(parsed.script)) {
          violations.push(`${file}:${lineNumber} runs "bun run ${parsed.script}", which is not in package.json.`)
        }
      }
    }
  }
}

export function findMissingDocScripts(files: RepoFiles): string[] {
  const rootPkg = [...files].find(([path]) => basename(path) === 'package.json' && !path.includes('/'))
  if (!rootPkg) return []
  const parsed = JSON.parse(rootPkg[1]) as { scripts?: Record<string, string> }
  const scripts = new Set(Object.keys(parsed.scripts ?? {}))
  const violations: string[] = []

  for (const [file, text] of files) {
    if (!isDocument(file)) continue
    let fence: FenceState | null = null
    for (const [index, line] of text.split('\n').entries()) {
      const nextFence = updateFence(line, fence)
      if (nextFence !== fence) {
        fence = nextFence
        continue
      }
      if (fence) {
        checkCommandLine(stripShellComment(line), file, index + 1, scripts, violations)
        continue
      }
      for (const match of line.matchAll(/`([^`]+)`/g)) {
        checkCommandLine(stripShellComment(match[1]!), file, index + 1, scripts, violations)
      }
    }
  }

  return violations
}
