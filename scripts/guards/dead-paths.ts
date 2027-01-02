import { basename, dirname, join } from 'node:path/posix'
import { isDocument, type RepoFiles } from './repo-files'

const NUXT_SEGMENT = String.raw`(?:\[\[[\w-]+\]\]|\[\.\.\.[\w-]*\]|\[[\w-]+\])`
const REPO_PATH = new RegExp(
  String.raw`(?<![\w./-])(?:app|server|scripts|tests|public|\.claude|\.agents|\.github)\/(?:[\w./@+-]|${NUXT_SEGMENT})*(?:\w|${NUXT_SEGMENT})`,
  'g'
)
const RELATIVE_LINK = /\]\((?![a-z]+:|#|\/)([^)#\s]+)/g
const RELATIVE_ANCHOR_LINK = /\]\((?![a-z]+:|#|\/)([^)#\s]+\.md)#([a-zA-Z0-9_-]+)\)/g
const FENCE_RE = /^\s*(?:`{3,}|~{3,})/
const HEADING_RE = /^\s*#{1,6}\s+(.+?)\s*#*\s*$/
const MADE_BY_A_BUILD = /(?:^|\/)(?:dist|\.nuxt|\.output|node_modules|build|\.env|engine\.wasm)(?:\/|$)/
const TEMPLATE_PLACEHOLDER = /your-?game|YourGame|\[slug\]|<[^>]+>|XXXX|\[Name\]/

function withParents(path: string): string[] {
  const parent = dirname(path)
  return parent === '.' ? [path] : [path, ...withParents(parent)]
}

function markdownAnchors(text: string): Set<string> {
  const anchors = new Set<string>()
  const counts = new Map<string, number>()
  let inFence = false
  for (const line of text.split('\n')) {
    if (FENCE_RE.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    const match = HEADING_RE.exec(line)
    if (!match) continue
    const base = match[1]!
      .toLowerCase()
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[^\p{L}\p{N}\s_-]/gu, '')
      .trim()
      .replace(/\s/g, '-')
    if (!base) continue
    const seen = counts.get(base) ?? 0
    counts.set(base, seen + 1)
    anchors.add(seen === 0 ? base : `${base}-${seen}`)
  }
  return anchors
}

export function findDeadPaths(
  files: RepoFiles,
  tracked: readonly string[],
  symlinks: ReadonlyMap<string, string | null> = new Map()
): string[] {
  const expanded = [
    ...tracked,
    ...[...symlinks].flatMap(([link, target]) => target
      ? tracked.filter(path => path.startsWith(`${target}/`)).map(path => `${link}${path.slice(target.length)}`)
      : [])
  ]
  const known = new Set(expanded.flatMap(withParents))
  const anchorsByFile = new Map<string, Set<string>>()
  for (const [file, text] of files) {
    if (file.endsWith('.md')) anchorsByFile.set(file, markdownAnchors(text))
  }

  return [...files].flatMap(([file, text]) => {
    if (!isDocument(file) && basename(file) !== 'package.json') return []
    const lines = text.split('\n')
    let inFence = false
    const violations: string[] = []

    for (const [index, line] of lines.entries()) {
      if (isDocument(file) && FENCE_RE.test(line)) {
        inFence = !inFence
        continue
      }
      if (inFence) continue

      const links = [...line.matchAll(RELATIVE_LINK)].map(match => [join(dirname(file), match[1]!)])
      const paths = line.replace(RELATIVE_LINK, '').match(REPO_PATH) ?? []
      for (const candidates of [...links, ...paths.map(path => [path, join(dirname(file), path)])]) {
        const primary = candidates[0]!
        if (TEMPLATE_PLACEHOLDER.test(primary)) continue
        const exists = candidates.some(path => known.has(path.replace(/\/$/, '')) || MADE_BY_A_BUILD.test(path))
        if (!exists) {
          violations.push(`${file}:${index + 1} names ${primary}, which does not exist.`)
        }
      }

      if (isDocument(file)) {
        for (const match of line.matchAll(RELATIVE_ANCHOR_LINK)) {
          const target = join(dirname(file), match[1]!)
          const anchor = match[2]!
          const anchors = anchorsByFile.get(target)
          if (!anchors) {
            if (!known.has(target)) {
              violations.push(`${file}:${index + 1} links to ${target}#${anchor}, but ${target} does not exist.`)
            }
          } else if (!anchors.has(anchor.toLowerCase())) {
            violations.push(`${file}:${index + 1} links to ${target}#${anchor}, which has no matching heading in ${target}.`)
          }
        }
      }
    }

    return violations
  })
}
