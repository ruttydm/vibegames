import { extname } from 'node:path/posix'
import ts from 'typescript'
import { extractVueBlocks, isDocument, lineAt, scriptKindForExt, scriptKindForVueAttrs, type RepoFiles } from './repo-files'

export interface Comment {
  text: string
  line: number
  lines: number
}

interface RawComment {
  body: string
  start: number
  end: number
}

const DIRECTIVE_RE = /^(?:\/\/\/?|\/\*\*?|<!--|#)\s*(?:eslint-|@ts-|@type \{|shellcheck |GENERATED\b)/
const SUPPRESSION_DIRECTIVE_RE = /^(?:\/\/\/?|\/\*\*?|<!--)\s*(?:@ts-(?:ignore|expect-error|nocheck)\b|eslint-disable(?:-next-line|-line)?\b)/
const SECTION_RE = /\bMARK:|^(?:\/\/|\/\*|<!--|#)\s*[-=─━*#]{3,}/m
const HISTORY_RE = /\b(?:TODO|FIXME|HACK|XXX|workaround|backwards?[- ]compat\w*|deprecated)\b/i

const SCRIPT_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs'])
const STYLE_COMMENT_RE = /"[^"\n]*"|'[^'\n]*'|url\([^)]*\)|(?<comment>\/\*[\s\S]*?\*\/)/g
const HASH_COMMENT_RE = /^[ \t]*(?<comment>#(?!!|include)[^\n]*)/gm
const HTML_COMMENT_RE = /<!--[\s\S]*?-->/g

function scanScriptTokens(text: string, kind: ts.ScriptKind): RawComment[] {
  const sf = ts.createSourceFile('file.ts', text, ts.ScriptTarget.Latest, true, kind)
  const seen = new Map<number, RawComment>()
  const add = (ranges: readonly ts.CommentRange[] | undefined) => {
    if (!ranges) return
    for (const range of ranges) {
      if (seen.has(range.pos)) continue
      seen.set(range.pos, { body: text.slice(range.pos, range.end), start: range.pos, end: range.end })
    }
  }
  const visit = (node: ts.Node): void => {
    add(ts.getLeadingCommentRanges(text, node.pos))
    add(ts.getTrailingCommentRanges(text, node.end))
    for (const child of node.getChildren(sf)) visit(child)
  }
  visit(sf)
  return [...seen.values()].sort((a, b) => a.start - b.start)
}

function scanRegex(text: string, syntax: RegExp): RawComment[] {
  return [...text.matchAll(syntax)].flatMap((match) => {
    const body = match.groups?.comment
    if (body === undefined) return []
    const start = (match.index ?? 0) + match[0].indexOf(body)
    return [{ body, start, end: start + body.length }]
  })
}

function scanHtmlComments(text: string, offset: number): RawComment[] {
  return [...text.matchAll(HTML_COMMENT_RE)].map((match) => {
    const start = offset + (match.index ?? 0)
    return { body: match[0], start, end: start + match[0].length }
  })
}

function scanRawComments(path: string, text: string): RawComment[] {
  if (path.endsWith('.vue')) {
    const found: RawComment[] = []
    for (const block of extractVueBlocks(text)) {
      if (block.tag === 'script') {
        found.push(...scanScriptTokens(block.body, scriptKindForVueAttrs(block.attrs)).map(c => ({ body: c.body, start: c.start + block.bodyStart, end: c.end + block.bodyStart })))
      } else if (block.tag === 'style') {
        found.push(...scanRegex(block.body, STYLE_COMMENT_RE).map(c => ({ body: c.body, start: c.start + block.bodyStart, end: c.end + block.bodyStart })))
      } else if (block.tag === 'template') {
        found.push(...scanHtmlComments(block.body, block.bodyStart))
      }
    }
    return found.sort((a, b) => a.start - b.start)
  }
  const ext = extname(path)
  if (SCRIPT_EXTS.has(ext)) return scanScriptTokens(text, scriptKindForExt(ext))
  if (ext === '.css') return scanRegex(text, STYLE_COMMENT_RE)
  if (ext === '.sh' || ext === '.yml' || ext === '.yaml') return scanRegex(text, HASH_COMMENT_RE)
  return []
}

function blankRanges(text: string, ranges: readonly RawComment[]): string {
  if (ranges.length === 0) return text
  let out = ''
  let cursor = 0
  for (const { start, end } of ranges) {
    if (start < cursor) continue
    out += text.slice(cursor, start)
    out += text.slice(start, end).replace(/[^\n]/g, ' ')
    cursor = end
  }
  return out + text.slice(cursor)
}

export function stripCodeComments(path: string, text: string): string {
  return blankRanges(text, scanRawComments(path, text))
}

export function findComments(path: string, text: string): Comment[] {
  const found = scanRawComments(path, text).filter(({ body }) => !DIRECTIVE_RE.test(body))
  const comments: Array<Comment & { end: number }> = []
  for (const { body, start, end } of found) {
    const previous = comments.at(-1)
    const aloneOnLine = /(?:^|\n)[ \t]*$/.test(text.slice(Math.max(0, start - 200), start))
    if (previous && aloneOnLine && !body.startsWith('/*') && !body.startsWith('<!--') && /^[ \t]*\n[ \t]*$/.test(text.slice(previous.end, start))) {
      previous.text += `\n${body}`
      previous.lines += 1
      previous.end = end
      continue
    }
    comments.push({ text: body, line: lineAt(text, start), lines: body.split('\n').length, end })
  }
  return comments
}

export function findSuppressionsInFile(path: string, text: string): string[] {
  return scanRawComments(path, text)
    .filter(({ body }) => SUPPRESSION_DIRECTIVE_RE.test(body))
    .map(({ body, start }) => `${path}:${lineAt(text, start)} ${body.split('\n')[0]!.trim().slice(0, 90)}`)
}

const cache = new WeakMap<RepoFiles, Array<Comment & { path: string }>>()

export function isScannedCode(path: string): boolean {
  if (isDocument(path) || path.endsWith('.json')) return false
  return path.startsWith('app/') || path.startsWith('server/')
}

function commentsIn(files: RepoFiles): Array<Comment & { path: string }> {
  const known = cache.get(files)
  if (known) return known
  const comments = [...files]
    .filter(([path]) => isScannedCode(path))
    .flatMap(([path, text]) => findComments(path, text).map(comment => ({ ...comment, path })))
  cache.set(files, comments)
  return comments
}

const place = ({ path, line, text }: Comment & { path: string }) =>
  `${path}:${line} ${text.split('\n')[0]!.trim().slice(0, 90)}`

export function findSectionCommentsInFile(path: string, text: string): string[] {
  return findComments(path, text)
    .filter(({ text: body }) => SECTION_RE.test(body))
    .map(comment => place({ ...comment, path }))
}

export function findHistoryCommentsInFile(path: string, text: string): string[] {
  return findComments(path, text)
    .filter(({ text: body }) => HISTORY_RE.test(body))
    .map(comment => place({ ...comment, path }))
}

export const sectionComments = (files: RepoFiles): string[] =>
  commentsIn(files).filter(({ text }) => SECTION_RE.test(text)).map(place)

export const historyComments = (files: RepoFiles): string[] =>
  commentsIn(files).filter(({ text }) => HISTORY_RE.test(text)).map(place)
