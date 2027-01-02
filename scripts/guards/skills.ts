import { countLines, type RepoFiles } from './repo-files'

export const MAX_SKILL_LINES = 500

const SKILL_ROOTS = ['.agents/skills', '.claude/skills'] as const
const FRONTMATTER_RE = /^---\n([\s\S]*?)\n---\n/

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
    const nameMatch = /^name:\s*(.+)$/m.exec(front)
    const descMatch = /^description:\s*(.+)$/m.exec(front)
    if (!nameMatch || nameMatch[1]!.trim() !== folderName) {
      violations.push(`${skillPath} frontmatter name must match folder "${folderName}".`)
    }
    if (!descMatch || descMatch[1]!.trim().length < 10) {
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
