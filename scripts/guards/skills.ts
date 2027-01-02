import { countLines, type RepoFiles } from './repo-files'

export const MAX_SKILL_LINES = 500

const SKILL_ROOTS = ['.agents/skills', '.claude/skills'] as const
const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/

function unquote(value: string): string {
  const trimmed = value.trim()
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith('\'') && trimmed.endsWith('\''))) {
    return trimmed.slice(1, -1).trim()
  }
  return trimmed
}

function parseFrontmatterField(front: string, key: string): string | null {
  const lines = front.split(/\r?\n/)
  const prefix = `${key}:`
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    if (!line.startsWith(prefix)) continue
    const inline = line.slice(prefix.length).trim()
    if (inline && !/^[>|][-+]?$/.test(inline)) return unquote(inline)
    const parts: string[] = []
    for (let j = i + 1; j < lines.length; j++) {
      const next = lines[j]!
      if (/^[ \t]+/.test(next)) parts.push(next.trim())
      else if (next.trim() === '') parts.push('')
      else break
    }
    return parts.join(' ').trim()
  }
  return null
}

export function findSkillViolations(
  tracked: readonly string[],
  files: RepoFiles,
  symlinks: ReadonlyMap<string, string | null> = new Map()
): string[] {
  const trackedSet = new Set(tracked)
  const dirs = new Map<string, string>()
  const symlinkEntries = new Set<string>()

  for (const path of tracked) {
    if (path === '.claude/skills' && symlinks.has(path)) {
      const target = symlinks.get(path)
      if (!target) symlinkEntries.add(path)
      continue
    }
    for (const root of SKILL_ROOTS) {
      if (!path.startsWith(`${root}/`)) continue
      const rest = path.slice(root.length + 1)
      const slash = rest.indexOf('/')
      if (slash > 0) {
        const name = rest.slice(0, slash)
        dirs.set(`${root}/${name}`, name)
      } else if (symlinks.has(path)) {
        symlinkEntries.add(path)
      }
    }
  }

  const violations: string[] = []
  for (const [dir, folderName] of [...dirs].sort(([a], [b]) => a.localeCompare(b))) {
    const skillPath = `${dir}/SKILL.md`
    if (!trackedSet.has(skillPath)) {
      violations.push(`${dir} has no SKILL.md. Add ${skillPath}, or delete the folder.`)
      continue
    }
    const content = files.get(skillPath) ?? ''
    const front = FRONTMATTER_RE.exec(content)?.[1]
    if (!front) {
      violations.push(`${skillPath} is missing YAML frontmatter (name and description).`)
      continue
    }
    const name = parseFrontmatterField(front, 'name')
    const desc = parseFrontmatterField(front, 'description')
    if (!name || name !== folderName) {
      violations.push(`${skillPath} frontmatter name must match folder "${folderName}".`)
    }
    if (!desc || desc.length < 10) {
      violations.push(`${skillPath} frontmatter must include a trigger description.`)
    }
  }

  for (const link of [...symlinkEntries].sort()) {
    const target = symlinks.get(link)
    if (!target) {
      violations.push(`${link} is a broken skill symlink.`)
    } else if (link !== '.claude/skills' && !trackedSet.has(`${target}/SKILL.md`)) {
      violations.push(`${link} links to ${target}, which has no SKILL.md.`)
    }
  }
  return violations
}

export function findLongSkills(files: RepoFiles): string[] {
  return [...files]
    .filter(([path]) => /^\.(?:agents|claude)\/skills\/[^/]+\/SKILL\.md$/.test(path))
    .filter(([, text]) => countLines(text) > MAX_SKILL_LINES)
    .map(([path, text]) => `${path} (${countLines(text)} lines > ${MAX_SKILL_LINES})`)
}
