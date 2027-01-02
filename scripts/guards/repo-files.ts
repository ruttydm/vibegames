import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, readFileSync, readlinkSync, statSync } from 'node:fs'
import { basename, dirname, extname, relative, resolve } from 'node:path'
import ts from 'typescript'

export const REPO_ROOT = resolve(import.meta.dir, '../..')

export type RepoFiles = ReadonlyMap<string, string>

export interface FenceState {
  char: string
  len: number
}

const FENCE_RE = /^\s*(`{3,}|~{3,})/

export function updateFence(line: string, fence: FenceState | null): FenceState | null {
  const match = FENCE_RE.exec(line)
  if (!match) return fence
  const token = match[1]!
  const char = token[0]!
  const rest = line.slice(match.index + match[0].length)
  if (!fence) {
    if (char === '`' && rest.includes('`')) return null
    return { char, len: token.length }
  }
  if (char === fence.char && token.length >= fence.len && rest.trim() === '') return null
  return fence
}

export function scriptKindForExt(ext: string): ts.ScriptKind {
  if (ext === '.tsx') return ts.ScriptKind.TSX
  if (ext === '.jsx') return ts.ScriptKind.JSX
  if (ext === '.js' || ext === '.mjs') return ts.ScriptKind.JS
  return ts.ScriptKind.TS
}

export function scriptKindForVueAttrs(attrs: string): ts.ScriptKind {
  const match = /\blang\s*=\s*['"]?([a-zA-Z]+)['"]?/i.exec(attrs)
  const lang = match?.[1]?.toLowerCase() ?? 'js'
  if (lang === 'tsx') return ts.ScriptKind.TSX
  if (lang === 'ts') return ts.ScriptKind.TS
  if (lang === 'jsx') return ts.ScriptKind.JSX
  return ts.ScriptKind.JS
}

export interface VueBlock {
  tag: 'script' | 'style' | 'template'
  attrs: string
  body: string
  bodyStart: number
  blockStart: number
  blockEnd: number
  lineOffset: number
}

const CODE_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.vue'])
const CONFIG_EXTS = new Set(['.css', '.sh', '.yml', '.yaml'])
const DOC_EXTS = new Set(['.md'])
const ROOTS = ['app/', 'server/', 'scripts/', 'tests/', '.agents/', '.claude/', '.github/']

export function isDocument(path: string): boolean {
  return DOC_EXTS.has(extname(path))
}

export function isProduction(path: string): boolean {
  if (!path.startsWith('app/') && !path.startsWith('server/')) return false
  return CODE_EXTS.has(extname(path))
}

export function isMeasured(path: string): boolean {
  if (basename(path) === 'package.json' || isDocument(path)) return true
  if (!ROOTS.some(root => path.startsWith(root))) return false
  const ext = extname(path)
  return CODE_EXTS.has(ext) || CONFIG_EXTS.has(ext)
}

export function countLines(text: string): number {
  if (text.length === 0) return 0
  const newlines = text.split('\n').length - 1
  return text.endsWith('\n') ? newlines : newlines + 1
}

export function lineAt(text: string, index: number): number {
  let line = 1
  for (let at = text.indexOf('\n'); at !== -1 && at < index; at = text.indexOf('\n', at + 1)) line++
  return line
}

function findTagClose(text: string, start: number): number {
  let quote: '"' | '\'' | null = null
  for (let i = start; i < text.length; i++) {
    const ch = text[i]!
    if (quote) {
      if (ch === quote) quote = null
    } else if (ch === '"' || ch === '\'') {
      quote = ch
    } else if (ch === '>') {
      return i
    }
  }
  return -1
}

function findMatchingTemplateClose(text: string, start: number): number {
  const tagRe = /<!--[\s\S]*?-->|<(\/?)template(?=[\s>/])/gi
  tagRe.lastIndex = start
  let depth = 1
  let match: RegExpExecArray | null
  while ((match = tagRe.exec(text)) !== null) {
    if (match[0].startsWith('<!--')) continue
    if (match[1] === '/') {
      depth--
      if (depth === 0) return match.index
    } else {
      const openEnd = findTagClose(text, match.index + match[0].length)
      if (openEnd === -1) return -1
      if (text[openEnd - 1] !== '/') depth++
      tagRe.lastIndex = openEnd + 1
    }
  }
  return -1
}

/** Extracts top-level <script>, <style>, and <template> blocks, respecting HTML comments, nested <template>, self-closing tags, and quoted `>` in attributes. */
export function extractVueBlocks(text: string): VueBlock[] {
  const blocks: VueBlock[] = []
  const openRe = /<!--[\s\S]*?-->|<(script|style|template)(?=[\s>/])/gi
  let match: RegExpExecArray | null
  while ((match = openRe.exec(text)) !== null) {
    if (match[0].startsWith('<!--')) continue
    const tag = match[1]!.toLowerCase() as VueBlock['tag']
    const openEnd = findTagClose(text, match.index + match[0].length)
    if (openEnd === -1) break
    if (text[openEnd - 1] === '/') {
      openRe.lastIndex = openEnd + 1
      continue
    }
    const closeTag = `</${tag}>`
    const closeIdx = tag === 'template'
      ? findMatchingTemplateClose(text, openEnd + 1)
      : text.toLowerCase().indexOf(closeTag, openEnd + 1)
    if (closeIdx === -1) break
    const bodyStart = openEnd + 1
    blocks.push({
      tag,
      attrs: text.slice(match.index + match[0].length, openEnd),
      body: text.slice(bodyStart, closeIdx),
      bodyStart,
      blockStart: match.index,
      blockEnd: closeIdx + closeTag.length,
      lineOffset: lineAt(text, bodyStart) - 1
    })
    openRe.lastIndex = closeIdx + closeTag.length
  }
  return blocks
}

function pathExistsOnDisk(abs: string): boolean {
  try {
    lstatSync(abs)
    return true
  } catch {
    return false
  }
}

function isRegularFile(abs: string): boolean {
  try {
    return statSync(abs).isFile()
  } catch {
    return false
  }
}

export function listRepoPaths(root = REPO_ROOT): string[] {
  const out = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024
  })
  return [...new Set(out.split('\0'))]
    .filter(path => path.length > 0 && pathExistsOnDisk(resolve(root, path)))
    .sort()
}

export function listStagedPaths(root = REPO_ROOT): string[] {
  const out = execFileSync('git', ['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMRT'], {
    cwd: root,
    encoding: 'utf8'
  })
  return out.split('\0').filter(Boolean)
}

export function readStagedText(path: string, maxBytes = 2 * 1024 * 1024, root = REPO_ROOT): string | null {
  try {
    const buf = execFileSync('git', ['show', `:${path}`], { cwd: root, maxBuffer: maxBytes + 1024 })
    if (buf.length > maxBytes || buf.includes(0)) return null
    return buf.toString('utf8')
  } catch {
    return null
  }
}

export function findRepoSymlinks(paths: readonly string[], root = REPO_ROOT): Map<string, string | null> {
  const links = new Map<string, string | null>()
  for (const path of paths) {
    const abs = resolve(root, path)
    if (!lstatSync(abs).isSymbolicLink()) continue
    const target = resolve(dirname(abs), readlinkSync(abs))
    const rel = relative(root, target).split('\\').join('/')
    links.set(path, !rel.startsWith('..') && existsSync(target) ? rel : null)
  }
  return links
}

export function loadRepoFiles(paths: readonly string[], root = REPO_ROOT): RepoFiles {
  return new Map(
    paths
      .filter(path => isMeasured(path) && isRegularFile(resolve(root, path)))
      .map(path => [path, readFileSync(resolve(root, path), 'utf8')])
  )
}
