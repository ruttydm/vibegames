import { basename, dirname, join } from 'node:path/posix'
import { isDocument, updateFence, type FenceState, type RepoFiles } from './repo-files'

const NUXT_SEGMENT = String.raw`(?:\[\[[\w-]+\]\]|\[\.\.\.[\w-]*\]|\[[\w-]+\])`
const REPO_PATH = new RegExp(
  String.raw`(?<![\w./-])(?:app|server|scripts|tests|public|\.claude|\.agents|\.github)\/(?:[\w./@+-]|${NUXT_SEGMENT})*(?:\w|${NUXT_SEGMENT})`,
  'g'
)
const RELATIVE_LINK = /\]\((?![a-z]+:|#|\/)([^)#\s]+)(?:#([a-zA-Z0-9_-]+))?\)/g
const SAME_FILE_ANCHOR = /\]\(#([a-zA-Z0-9_-]+)\)/g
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
  let fence: FenceState | null = null
  for (const line of text.split('\n')) {
    const nextFence = updateFence(line, fence)
    if (nextFence !== fence) {
      fence = nextFence
      continue
    }
    if (fence) continue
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
  for (const [link, target] of symlinks) {
    if (!target) continue
    for (const [file, anchors] of [...anchorsByFile]) {
      if (file.startsWith(`${target}/`)) anchorsByFile.set(`${link}${file.slice(target.length)}`, anchors)
    }
  }

  return [...files].flatMap(([file, text]) => {
    if (!isDocument(file) && basename(file) !== 'package.json') return []
    const lines = text.split('\n')
    let fence: FenceState | null = null
    const violations: string[] = []

    for (const [index, line] of lines.entries()) {
      if (isDocument(file)) {
        const nextFence = updateFence(line, fence)
        if (nextFence !== fence) {
          fence = nextFence
          continue
        }
        if (fence) continue
      }

      if (isDocument(file)) {
        for (const match of line.matchAll(RELATIVE_LINK)) {
          const target = join(dirname(file), match[1]!)
          const anchor = match[2]
          if (TEMPLATE_PLACEHOLDER.test(target)) continue
          const exists = known.has(target.replace(/\/$/, '')) || MADE_BY_A_BUILD.test(target)
          if (!exists) {
            violations.push(`${file}:${index + 1} links to ${target}${anchor ? `#${anchor}` : ''}, which does not exist.`)
            continue
          }
          if (anchor) {
            const anchors = anchorsByFile.get(target)
            if (anchors && !anchors.has(anchor.toLowerCase())) {
              violations.push(`${file}:${index + 1} links to ${target}#${anchor}, which has no matching heading in ${target}.`)
            }
          }
        }
        const ownAnchors = anchorsByFile.get(file)
        if (ownAnchors) {
          for (const match of line.matchAll(SAME_FILE_ANCHOR)) {
            const anchor = match[1]!
            if (!ownAnchors.has(anchor.toLowerCase())) {
              violations.push(`${file}:${index + 1} links to #${anchor}, which has no matching heading in ${file}.`)
            }
          }
        }
      }

      const paths = line.replace(RELATIVE_LINK, '').match(REPO_PATH) ?? []
      for (const path of paths) {
        if (TEMPLATE_PLACEHOLDER.test(path)) continue
        const candidates = [path, join(dirname(file), path)]
        const exists = candidates.some(candidate => known.has(candidate.replace(/\/$/, '')) || MADE_BY_A_BUILD.test(candidate))
        if (!exists) {
          violations.push(`${file}:${index + 1} names ${path}, which does not exist.`)
        }
      }
    }

    return violations
  })
}
