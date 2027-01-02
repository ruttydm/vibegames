import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, readFileSync, readlinkSync } from 'node:fs'
import { basename, dirname, extname, relative, resolve } from 'node:path'

export const REPO_ROOT = resolve(import.meta.dir, '../..')

export type RepoFiles = ReadonlyMap<string, string>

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

function pathExistsOnDisk(abs: string): boolean {
  try {
    lstatSync(abs)
    return true
  } catch {
    return false
  }
}

export function listRepoPaths(root = REPO_ROOT): string[] {
  const out = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024
  })
  return [...new Set(out.split('\n'))]
    .filter(path => path.length > 0 && pathExistsOnDisk(resolve(root, path)))
    .sort()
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
      .filter(path => isMeasured(path) && existsSync(resolve(root, path)) && !lstatSync(resolve(root, path)).isDirectory())
      .map(path => [path, readFileSync(resolve(root, path), 'utf8')])
  )
}
