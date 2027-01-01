import { choices, pick, SHAPES, shuffled, sign, type Random, type Tile } from './figures'
import type { Draft, Level } from './question'

const SECONDS = [4, 5, 6] as const

/** Different signs, each in its own ink */
function signs(random: Random, n: number): { tile: Tile; name: string }[] {
  return shuffled(random, SHAPES).slice(0, n).map((shape, i) => ({ tile: [sign(shape, i % 4, 32)], name: shape }))
}

function where(random: Random, level: Level): Draft {
  const n = [4, 6, 9][level - 1]!, cols = level === 1 ? 2 : 3
  const shown = shuffled(random, signs(random, n)), spot = Math.floor(random() * n)
  return {
    ask: 'Which sign was on the question mark?',
    study: { ask: 'Remember where every sign is', figure: { kind: 'tiles', cols, tiles: shown.map(({ tile }) => tile) }, seconds: SECONDS[level - 1]! + (level === 3 ? 2 : 0) },
    figure: { kind: 'tiles', cols, tiles: shown.map((_, i) => i === spot ? null : []) },
    ...choices(random, shown[spot]!.tile, shuffled(random, shown.filter((_, i) => i !== spot)).map(({ tile }) => tile), level === 1 ? 4 : 6),
    why: `It was the ${shown[spot]!.name}.`
  }
}

function gone(random: Random, level: Level): Draft {
  const n = [4, 6, 7][level - 1]!, all = signs(random, n + 3), shown = all.slice(0, n), lost = pick(random, shown)
  const rest = shuffled(random, shown.filter(item => item !== lost))
  return {
    ask: 'They moved around, and one sign is gone. Which one?',
    study: { ask: 'Remember every sign', figure: { kind: 'tiles', cols: Math.ceil(n / 2), tiles: shuffled(random, shown).map(({ tile }) => tile) }, seconds: SECONDS[level - 1]! },
    figure: { kind: 'tiles', cols: Math.ceil(rest.length / 2), tiles: rest.map(({ tile }) => tile) },
    ...choices(random, lost.tile, all.slice(n).map(({ tile }) => tile), 4),
    why: `The ${lost.name} is gone. The other three were never there.`
  }
}

function backwards(random: Random, level: Level): Draft {
  const digits = shuffled(random, '123456789'.split('')).slice(0, 3 + level), right = [...digits].reverse()
  const swap = (i: number) => right.map((d, j) => j === i ? right[i + 1]! : j === i + 1 ? right[i]! : d)
  const wrong = [...right.slice(1).map((_, i) => swap(i)), digits]
  return {
    ask: 'What was the number, read backwards?',
    study: { ask: 'Remember this number', figure: { kind: 'word', text: digits.join('') }, seconds: SECONDS[level - 1]! },
    ...choices(random, right.join(''), shuffled(random, wrong).map(d => d.join('')), 4),
    why: `${digits.join('')} backwards is ${right.join('')}.`
  }
}

export function memory(random: Random, level: Level): Draft {
  return pick(random, [where, where, gone, backwards])(random, level)
}
export { backwards, gone, where }
