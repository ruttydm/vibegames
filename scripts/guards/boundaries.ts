import { stripCodeComments } from './comments'
import { extractImports, resolveImport, type KnownPaths } from './imports'
import { extractVueBlocks, lineAt, type RepoFiles } from './repo-files'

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
  'app/games/waterloo/engine.ts',
  'app/games/waterloo/orders.ts',
  'app/games/mudcrowns/engine.ts',
  'app/games/mudcrowns/lords.ts',
  'app/games/mudcrowns/land.ts',
  'app/games/overthetop/engine.ts',
  'app/games/overthetop/generals.ts',
  'app/games/overthetop/town.ts',
  'app/games/digin/engine.ts',
  'app/games/digin/horde.ts',
  'app/games/digin/arms.ts',
  'app/games/digin/helpers.ts',
  'app/games/digin/land.ts',
  'app/games/digin/flow.ts',
  'app/games/bumpercrop/field.ts',
  'app/games/mindthestep/raid.ts',
  'app/games/auralis/fight.ts',
  'app/games/treadlightly/engine.ts',
  'app/games/heavystarch/engine.ts',
  'app/games/heavystarch/bot.ts',
  'app/games/deepfurrow/engine.ts',
  'app/games/deepfurrow/bot.ts',
  'app/games/deepfurrow/ground.ts',
  'app/games/peelout/engine.ts',
  'app/games/peelout/bot.ts',
  'app/games/peelout/cook.ts'
])

const NO_TRANSCENDENTAL_MATH_FILES = new Set([
  'app/games/snake/engine.ts',
  'app/games/waterloo/engine.ts',
  'app/games/bumpercrop/field.ts',
  'app/games/heavystarch/engine.ts',
  'app/games/deepfurrow/engine.ts'
])

const NO_TICK_RND_SCREEN_FILES = new Set([
  'app/games/mudcrowns/view.ts',
  'app/games/overthetop/view.ts',
  'app/games/digin/view.ts',
  'app/components/game/MudCrownsGame.vue',
  'app/components/game/OverTheTopGame.vue',
  'app/components/game/DigInGame.vue'
])

const RAW_WS_RE = /\bnew\s+(?:(?:globalThis|window)\.)?WebSocket\s*\(\s*(?!socketUrl\s*\()/g
const RAW_WS_HANDLER_RE = /\bdefineWebSocketHandler\s*\(/g
const MATH_RANDOM_RE = /\bMath\.random\b/g
const TRANSCENDENTAL_MATH_RE = /\bMath\.(?:sin|cos|tan|atan|atan2|asin|acos|pow|exp|log|hypot)\s*\(/g
const TICK_RND_RE = /\.rnd\s*\(/g
const EXTERNAL_IMG_RE = /<img\b[^>]*\bsrc\s*=\s*['"]https?:\/\//gi
const EXTERNAL_CSS_URL_RE = /url\(\s*['"]?https?:\/\//gi

function gameSlugOf(path: string): string | null {
  const match = /^app\/games\/([^/]+)\//.exec(path)
  return match?.[1] ?? null
}

function checkImports(path: string, text: string, files: KnownPaths, violations: BoundaryViolation[]): void {
  const imports = extractImports(path, text)
  const slug = gameSlugOf(path)
  const isClientFile = path.startsWith('app/') && !WHEREONEARTH_SERVER_ONLY.has(path)

  for (const ref of imports) {
    if (path.startsWith('server/') && path !== 'server/utils/database.ts' && ref.source === 'postgres' && !ref.isTypeOnly) {
      violations.push({
        file: path,
        line: ref.line,
        message: 'only server/utils/database.ts may open PostgreSQL connections; import types only or use database.ask().'
      })
    }

    const target = resolveImport(files, path, ref.source)
    if (!target) continue

    if (isClientFile && target.startsWith('server/') && !ref.isTypeOnly) {
      violations.push({
        file: path,
        line: ref.line,
        message: `client code cannot import runtime server code (${ref.source}); use import type or an API endpoint.`
      })
    }

    if (isClientFile && WHEREONEARTH_SERVER_ONLY.has(target)) {
      violations.push({
        file: path,
        line: ref.line,
        message: `client code cannot import server-only Where on Earth data (${ref.source}); serve via /api/whereonearth/ tokens.`
      })
    }

    if (path.startsWith('app/') && !path.startsWith('app/finds/') && (target === 'app/finds/index.ts' || target === 'app/finds')) {
      violations.push({
        file: path,
        line: ref.line,
        message: 'client code must lazy-load finds through app/finds/load.ts instead of importing app/finds/index.ts.'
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

  if (path.startsWith('app/') && path !== 'app/composables/useCopies.ts') {
    for (const match of stripped.matchAll(RAW_WS_RE)) {
      violations.push({
        file: path,
        line: lineAt(stripped, match.index ?? 0),
        message: 'open every client WebSocket with socketUrl(...) from app/composables/useCopies.ts so multi-copy deploys stay isolated.'
      })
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
        message: 'deterministic lockstep engines must not use Math.random; use the seeded RNG inside a tick.'
      })
    }
  }

  if (NO_TRANSCENDENTAL_MATH_FILES.has(path)) {
    for (const match of stripped.matchAll(TRANSCENDENTAL_MATH_RE)) {
      violations.push({
        file: path,
        line: lineAt(stripped, match.index ?? 0),
        message: `avoid ${match[0].slice(0, -1)} in cross-browser lockstep math; stick to +, -, *, / and Math.sqrt.`
      })
    }
  }

  if (NO_TICK_RND_SCREEN_FILES.has(path)) {
    for (const match of stripped.matchAll(TICK_RND_RE)) {
      violations.push({
        file: path,
        line: lineAt(stripped, match.index ?? 0),
        message: 'never call .rnd() from view/screen code; RNG must only advance inside a simulation tick.'
      })
    }
  }

  if (path.startsWith('app/')) {
    if (path.endsWith('.vue')) {
      for (const block of extractVueBlocks(stripped)) {
        const pattern = block.tag === 'template' ? EXTERNAL_IMG_RE : block.tag === 'style' ? EXTERNAL_CSS_URL_RE : null
        if (!pattern) continue
        for (const match of block.body.matchAll(pattern)) {
          violations.push({
            file: path,
            line: lineAt(block.body, match.index ?? 0) + block.lineOffset,
            message: 'external image URLs are not allowed; keep all visual assets local.'
          })
        }
      }
    } else if (path.endsWith('.css')) {
      for (const match of stripped.matchAll(EXTERNAL_CSS_URL_RE)) {
        violations.push({
          file: path,
          line: lineAt(stripped, match.index ?? 0),
          message: 'external image URLs are not allowed; keep all visual assets local.'
        })
      }
    }
  }
}

export function checkFileBoundaries(path: string, text: string, files: KnownPaths): BoundaryViolation[] {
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
