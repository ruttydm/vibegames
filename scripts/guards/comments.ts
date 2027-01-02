import { extname } from 'node:path/posix'
import { isDocument, type RepoFiles } from './repo-files'

export interface Comment {
  text: string
  line: number
  lines: number
}

const DIRECTIVE_RE = /^(?:\/\/\/?|\/\*\*?|<!--|#)\s*(?:eslint-|@ts-|@type \{|shellcheck |GENERATED\b)/
const SECTION_RE = /\bMARK:|^(?:\/\/|\/\*|<!--|#)\s*[-=─━*#]{3,}/
const HISTORY_RE = /\b(?:TODO|FIXME|HACK|XXX|workaround|backwards?[- ]compat\w*|deprecated)\b/i

const LINE_OR_BLOCK = String.raw`(?<comment>\/\/[^\n]*|\/\*[\s\S]*?\*\/)`
const QUOTED = String.raw`"(?:\\[\s\S]|[^"\\\n])*"`
const SYNTAX = {
  script: new RegExp(
    String.raw`${QUOTED}|'(?:\\[\s\S]|[^'\\\n])*'|${'`'}(?:\\[\s\S]|[^${'`'}\\] )*${'`'}|${LINE_OR_BLOCK}|(?<=(?:^|[(,=:[!&|?{};+>\n]|\breturn)\s*)\/(?![*/])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+\/[a-z]*`.replace(' ]*', ']*'),
    'g'
  ),
  style: /"[^"\n]*"|'[^'\n]*'|url\([^)]*\)|(?<comment>\/\*[\s\S]*?\*\/)/g,
  hash: /^[ \t]*(?<comment>#(?!!|include)[^\n]*)/gm
}
const SYNTAX_BY_EXT: Record<string, RegExp> = {
  '.ts': SYNTAX.script,
  '.tsx': SYNTAX.script,
  '.js': SYNTAX.script,
  '.jsx': SYNTAX.script,
  '.mjs': SYNTAX.script,
  '.css': SYNTAX.style,
  '.sh': SYNTAX.hash,
  '.yml': SYNTAX.hash,
  '.yaml': SYNTAX.hash
}
const VUE_PART_RE = /<(script|style)\b[^>]*>([\s\S]*?)<\/\1>|(?<comment><!--[\s\S]*?-->)/g

function scan(text: string, syntax: RegExp): Array<{ body: string, start: number }> {
  return [...text.matchAll(syntax)].flatMap((match) => {
    const body = match.groups?.comment
    return body === undefined ? [] : [{ body, start: (match.index ?? 0) + match[0].indexOf(body) }]
  })
}

function vueComments(text: string): Array<{ body: string, start: number }> {
  return [...text.matchAll(VUE_PART_RE)].flatMap((part) => {
    if (part.groups?.comment) return [{ body: part.groups.comment, start: part.index ?? 0 }]
    const offset = (part.index ?? 0) + part[0].indexOf('>') + 1
    return scan(part[2] ?? '', part[1] === 'script' ? SYNTAX.script : SYNTAX.style)
      .map(({ body, start }) => ({ body, start: start + offset }))
  })
}

function lineAt(text: string, index: number): number {
  let line = 1
  for (let at = text.indexOf('\n'); at !== -1 && at < index; at = text.indexOf('\n', at + 1)) line++
  return line
}

export function stripScriptComments(text: string): string {
  return text.replace(SYNTAX.script, (match, ...args) => {
    const groups = args.at(-1) as { comment?: string } | undefined
    if (!groups?.comment) return match
    return match.replace(/[^\n]/g, ' ')
  })
}

export function stripCodeComments(path: string, text: string): string {
  if (!path.endsWith('.vue')) return stripScriptComments(text)
  return text.replace(VUE_PART_RE, (match, tag: string | undefined, body: string | undefined) => {
    if (!tag || body === undefined) return match.replace(/[^\n]/g, ' ')
    if (tag !== 'script') return match
    const openEnd = match.indexOf('>') + 1
    return match.slice(0, openEnd) + stripScriptComments(body) + match.slice(openEnd + body.length)
  })
}

export function findComments(path: string, text: string): Comment[] {
  const syntax = SYNTAX_BY_EXT[extname(path)]
  if (!path.endsWith('.vue') && !syntax) return []
  const found = (path.endsWith('.vue') ? vueComments(text) : scan(text, syntax!))
    .filter(({ body }) => !DIRECTIVE_RE.test(body))
  const comments: Array<Comment & { end: number }> = []
  for (const { body, start } of found) {
    const previous = comments.at(-1)
    const aloneOnLine = /(?:^|\n)[ \t]*$/.test(text.slice(Math.max(0, start - 200), start))
    if (previous && aloneOnLine && !body.startsWith('/*') && /^[ \t]*\n[ \t]*$/.test(text.slice(previous.end, start))) {
      previous.text += `\n${body}`
      previous.lines += 1
      previous.end = start + body.length
      continue
    }
    comments.push({ text: body, line: lineAt(text, start), lines: body.split('\n').length, end: start + body.length })
  }
  return comments
}

const cache = new WeakMap<RepoFiles, Array<Comment & { path: string }>>()

function isScannedCode(path: string): boolean {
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
