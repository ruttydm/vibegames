import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'bun:test'
import { gameBySlug } from '../app/catalog'
import { asteroids } from '../app/games/asteroids/room'
import { deepfurrow } from '../app/games/deepfurrow/room'
import { digin } from '../app/games/digin/room'
import { heavystarch } from '../app/games/heavystarch/room'
import { liquidwar } from '../app/games/liquidwar/room'
import { mudcrowns } from '../app/games/mudcrowns/room'
import { overthetop } from '../app/games/overthetop/room'
import { peelout } from '../app/games/peelout/room'
import { snake } from '../app/games/snake/room'
import { treadlightly } from '../app/games/treadlightly/room'
import { waterloo } from '../app/games/waterloo/room'
import { PUBLIC_GAMES } from '../server/utils/publicGames'

const BATTLE_ROOMS = {
  asteroids, deepfurrow, digin, heavystarch, liquidwar, mudcrowns, overthetop, peelout, snake, treadlightly, waterloo
}

describe('rooms and public games agree with the catalog', () => {
  test('every battle room matches its catalog title, prefix and seat count', () => {
    for (const [slug, room] of Object.entries(BATTLE_ROOMS)) {
      const meta = gameBySlug(slug)
      expect(meta).toBeDefined()
      expect([meta!.title, meta!.label]).toContain(room.title)
      expect(room.prefix).toBe(meta!.room?.prefix)
      expect(room.seats).toBe(meta!.maxPlayers)
    }
  })

  test('every public match game matches its catalog title and fits within maxPlayers', () => {
    for (const [slug, entry] of Object.entries(PUBLIC_GAMES)) {
      const meta = gameBySlug(slug)
      expect(meta).toBeDefined()
      expect([meta!.title, meta!.label]).toContain(entry.title)
      expect(entry.seats).toBeGreaterThan(0)
      expect(entry.seats).toBeLessThanOrEqual(meta!.maxPlayers)
    }
  })

  test('every defineTable route references a catalog game with a room prefix', () => {
    const dir = join(import.meta.dir, '../server/routes')
    const slugs: string[] = []
    for (const file of readdirSync(dir)) {
      if (!file.endsWith('.ts')) continue
      const source = readFileSync(join(dir, file), 'utf8')
      for (const [, slug] of source.matchAll(/defineTable\(\s*'([^']+)'/g)) slugs.push(slug!)
    }
    expect(slugs.length).toBeGreaterThan(0)
    for (const slug of slugs) {
      const meta = gameBySlug(slug)
      expect(meta).toBeDefined()
      expect(meta!.room?.prefix).toMatch(/^[A-Z]+$/)
    }
  })
})
