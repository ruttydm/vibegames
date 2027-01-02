import { stripCodeComments } from './comments'
import { extractImports, resolveImport } from './imports'
import type { RepoFiles } from './repo-files'

export interface BoundaryViolation {
  file: string
  line: number
  message: string
}

const WHEREONEARTH_SERVER_ONLY = new Set([
  'app/games/whereonearth/countries.ts',
  'app/games/whereonearth/cities.ts',
  'app/games/whereonearth/engine.ts',
  'app/games/whereonearth/questions.ts',
  'app/games/whereonearth/places.ts',
  'app/games/whereonearth/mind.ts'
])

const DETERMINISTIC_LOCKSTEP_FILES = new Set([
  'app/games/snake/engine.ts',
  'app/games/mudcrowns/engine.ts',
  'app/games/overthetop/engine.ts',
  'app/games/digin/engine.ts',
  'app/games/bumpercrop/field.ts',
  'app/games/waterloo/engine.ts',
  'app/games/waterloo/orders.ts',
  'app/games/mindthestep/raid.ts',
  'app/games/auralis/fight.ts'
])

const EXTERNAL_IMAGE_RE = /<img\b[^>]*\bsrc\s*=\s*['"]https?:\/\/|url\(\s*['"]?https?:\/\//g
const RAW_WS_RE = /\bnew\s+WebSocket\s*\(([^)]*)\)/g
const RAW_WS_HANDLER_RE = /\bdefineWebSocketHandler\s*\(/g
const MATH_RANDOM_RE = /\bMath\.random\s*\(/g

function lineAt(text: string, index: number): number {
  let line = 1
  for (let at = text.indexOf('\n'); at !== -1 && at < index; at = text.indexOf('\n', at + 1)) line++
  return line
}

function gameSlugOf(path: string): string | null {
  const match = /^app\/games\/([^/]+)\//.exec(path)
  return match?.[1] ?? null
}

function checkImports(path: string, text: string, files: RepoFiles, violations: BoundaryViolation[]): void {
  const imports = extractImports(path, text)
  const slug = gameSlugOf(path)
  const isClientFile = path.startsWith('app/') && !WHEREONEARTH_SERVER_ONLY.has(path)
  const isComponentOrPage = path.startsWith('app/components/') || path.startsWith('app/pages/')

  for (const ref of imports) {
    const target = resolveImport(files, path, ref.source)
    if (!target) continue

    if (isClientFile && WHEREONEARTH_SERVER_ONLY.has(target)) {
      violations.push({
        file: path,
        line: ref.line,
        message: `client code cannot import server-only Where on Earth data (${ref.source}); serve via /api/whereonearth/ tokens.`
      })
    }

    if (isComponentOrPage && target === 'app/finds/index.ts') {
      violations.push({
        file: path,
        line: ref.line,
        message: 'components and pages must lazy-load finds through app/finds/load.ts instead of importing app/finds/index.ts.'
      })
    }

    if (slug && target.startsWith('app/games/')) {
      const targetSlug = gameSlugOf(target)
      if (targetSlug && targetSlug !== slug && (target.endsWith('/engine.ts') || target.endsWith('/room.ts'))) {
        violations.push({
          file: path,
          line: ref.line,
          message: `game "${slug}" cannot import another game's engine or room (${ref.source}).`
        })
      }
    }
  }
}

function checkPatterns(path: string, text: string, violations: BoundaryViolation[]): void {
  const stripped = stripCodeComments(path, text)

  if (path.startsWith('app/') && path !== 'app/utils/copies.ts') {
    for (const match of stripped.matchAll(RAW_WS_RE)) {
      if (!/\bsocketUrl\s*\(/.test(match[1] ?? '')) {
        violations.push({
          file: path,
          line: lineAt(stripped, match.index ?? 0),
          message: 'open every client WebSocket with socketUrl(...) from app/utils/copies.ts so multi-copy deploys stay isolated.'
        })
      }
    }
  }

  if (path.startsWith('server/') && path !== 'server/utils/rooms.ts') {
    for (const match of stripped.matchAll(RAW_WS_HANDLER_RE)) {
      violations.push({
        file: path,
        line: lineAt(stripped, match.index ?? 0),
        message: 'use defineRooms(...) from server/utils/rooms.ts instead of raw defineWebSocketHandler(...).'
      })
    }
  }

  if (DETERMINISTIC_LOCKSTEP_FILES.has(path)) {
    for (const match of stripped.matchAll(MATH_RANDOM_RE)) {
      violations.push({
        file: path,
        line: lineAt(stripped, match.index ?? 0),
        message: 'deterministic lockstep engines must not call Math.random(); use the seeded RNG inside a tick.'
      })
    }
  }

  if (path.startsWith('app/')) {
    for (const match of text.matchAll(EXTERNAL_IMAGE_RE)) {
      violations.push({
        file: path,
        line: lineAt(text, match.index ?? 0),
        message: 'external image URLs are not allowed; keep all visual assets local.'
      })
    }
  }
}

export function checkFileBoundaries(path: string, text: string, files: RepoFiles): BoundaryViolation[] {
  if (!path.startsWith('app/') && !path.startsWith('server/')) return []
  const violations: BoundaryViolation[] = []
  checkImports(path, text, files, violations)
  checkPatterns(path, text, violations)
  return violations
}

export function findBoundaryViolations(files: RepoFiles): string[] {
  const violations: BoundaryViolation[] = []
  for (const [path, text] of files) {
    violations.push(...checkFileBoundaries(path, text, files))
  }
  return violations.map(v => `${v.file}:${v.line} ${v.message}`)
}
