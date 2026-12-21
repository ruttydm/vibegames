import { describe, expect, test } from 'bun:test'
import { Party } from '../server/utils/partyManager'
import { capacity } from '../app/games/party/protocol'

function setup(count = 3) {
  const game = new Party('ABCD', 10000000)
  const ids = Array.from({ length: count }, (_, i) => game.add('Guest ' + i, '🍕'))
  game.start(0)
  return { game, ids, s: game.view }
}
describe('Midnight Fever', () => {
  for (const n of [2, 3, capacity]) {
    test('complete show, anonymous voting, replay with ' + n + ' guests', () => {
      const { game, ids, s } = setup(n)
      let now = 0
      const stars = new Set<string>()
      for (let i = 1; i <= n + 4; i++) {
        expect(s.round).toBe(i)
        expect(s.phase).toBe('play')
        const card = s.card!
        if (card.star) stars.add(card.star)
        for (const id of ids) {
          const value =
            card.act === 'draw'
              ? 'data:image/png;base64,AAAA'
              : card.act === 'drop'
                ? String(card.target! * 1000)
                : card.act === 'read'
                  ? '0'
                  : 'punchline'
          game.submit(id, value, now)
          game.submit(id, '1', now)
          expect(game.answers.get(id)).toBe(value)
        }
        now = s.end
        game.tick(now)
        if (n > 2 && ['write', 'draw', 'toast'].includes(card.act)) {
          expect(s.phase).toBe('vote')
          expect(s.entries.every((e) => !e.author)).toBe(true)
          for (const id of ids) {
            game.submit(id, game.mine(id)!, now)
            expect(game.votes.has(id)).toBe(false)
            game.submit(id, s.entries.find((e) => e.key !== game.mine(id))!.key, now)
          }
          now = s.end
          game.tick(now)
          expect(s.entries.reduce((sum, e) => sum + e.votes!, 0)).toBe(n)
        }
        expect(s.phase).toBe('reveal')
        expect(s.guests.every((g) => g.score >= 0)).toBe(true)
        now = s.end
        game.tick(now)
      }
      expect(stars.size).toBe(n)
      expect(s.phase).toBe('final')
      const last = game.deck
      game.lobby(now)
      game.start(now)
      expect(s.guests.every((g) => g.score === 0)).toBe(true)
      expect(game.deck.some((c) => c.act !== 'drop' && last.some((d) => d.prompt === c.prompt))).toBe(false)
    })
  }
  test('the TV takes no slot and timeouts cannot loop', () => {
    const { game, s } = setup(capacity)
    for (let i = 0; i < 2 * s.rounds; i++) game.tick(s.end)
    expect(s.phase).toBe('final')
    game.lobby(999999)
    expect(() => game.add('extra', '🍕')).toThrow()
  })
  test('midnight and manual pause preserve remaining time and submissions', () => {
    const { game, s, ids } = setup()
    s.midnight = 14000
    game.submit(ids[0]!, '0', 10)
    game.tick(4000)
    expect(s.celebrating).toBe(true)
    game.submit(ids[1]!, '1', 5000)
    expect(game.answers.size).toBe(1)
    game.tick(29000)
    expect(s.end).toBe(40000)
    game.pause(30000)
    game.tick(50000)
    expect(s.paused).toBe(10000)
    game.pause(51000)
    expect(s.end).toBe(61000)
  })
})
