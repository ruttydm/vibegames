import { expect, test } from 'bun:test'
import { atNight } from '../app/composables/usePageTheme'
import { useGames } from '../app/composables/useGames'

const light = (hex: string) => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255)
  .map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0)

test('every game has a dark ground that paper-white words read on', () => {
  for (const { slug, ground } of useGames().getAllGames()) {
    const night = atNight(ground)
    expect(night, slug).toMatch(/^#[0-9a-f]{6}$/)
    expect((light('#fdfaf0') + 0.05) / (light(night) + 0.05), slug).toBeGreaterThan(10)
  }
})
