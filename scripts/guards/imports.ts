import { dirname, join, normalize } from 'node:path/posix'
import type { RepoFiles } from './repo-files'

export interface ImportRef {
  source: string
  line: number
}

const VUE_SCRIPT_RE = /<script\b[^>]*>([\s\S]*?)<\/script>/gi
const IMPORT_RE = /^[ \t]*(?:import|export)\s+(?:type\s+)?(?:[^"';\n]*?\s+from\s+)?['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]\s*\)/gm

function lineAt(text: string, index: number): number {
  let line = 1
  for (let at = text.indexOf('\n'); at !== -1 && at < index; at = text.indexOf('\n', at + 1)) line++
  return line
}

function scanScript(text: string, lineOffset: number): ImportRef[] {
  const refs: ImportRef[] = []
  for (const match of text.matchAll(IMPORT_RE)) {
    const source = match[1] ?? match[2]
    if (!source) continue
    refs.push({ source, line: lineAt(text, match.index ?? 0) + lineOffset })
  }
  return refs
}

export function extractImports(path: string, text: string): ImportRef[] {
  if (!path.endsWith('.vue')) return scanScript(text, 0)
  const refs: ImportRef[] = []
  VUE_SCRIPT_RE.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = VUE_SCRIPT_RE.exec(text)) !== null) {
    const tagEnd = text.indexOf('>', match.index) + 1
    const offset = lineAt(text, tagEnd) - 1
    refs.push(...scanScript(match[1] ?? '', offset))
  }
  return refs
}

export function resolveImport(files: RepoFiles, from: string, source: string): string | null {
  let base: string
  if (source.startsWith('~/') || source.startsWith('@/')) {
    base = `app/${source.slice(2)}`
  } else if (source.startsWith('~~/') || source.startsWith('@@/')) {
    base = source.slice(3)
  } else if (source.startsWith('.')) {
    base = normalize(join(dirname(from), source))
  } else {
    return null
  }
  const candidates = [base, `${base}.ts`, `${base}.vue`, `${base}.mjs`, `${base}.js`, `${base}/index.ts`]
  return candidates.find(candidate => files.has(candidate)) ?? base
}
