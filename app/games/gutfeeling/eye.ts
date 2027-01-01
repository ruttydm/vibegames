import { between, pick, type Random } from './cast'
import type { Draft } from './question'

const PARTS: [words: string, percent: number][] = [['a third', 100 / 3], ['two thirds', 200 / 3], ['three quarters', 75], ['a quarter', 25], ['a fifth', 20], ['four fifths', 80], ['10 percent', 10], ['37 percent', 37], ['62 percent', 62], ['85 percent', 85], ['45 percent', 45], ['90 percent', 90]]
const SLIDE = { input: { t: 'slide' as const }, scale: { plain: 20 }, seconds: 15 }

export const EYES: Record<string, (random: Random) => Draft> = {
  jar(random) {
    const n = between(random, 45, 240)
    return { ask: 'How many sweets are in the jar?', picture: { t: 'jar', n, seed: between(random, 1, 9999) }, input: { t: 'number', unit: 'sweets' }, answer: n, scale: { ratio: 3 }, truth: `${n} sweets`, seconds: 15 }
  },
  pizza(random) {
    const gone = between(random, 6, 94)
    return { ask: 'How much of the pizza is gone, in percent?', picture: { t: 'pizza', gone, turn: between(random, 0, 359) }, input: { t: 'number', unit: 'percent' }, answer: gone, scale: { plain: 25 }, truth: `${gone} percent`, seconds: 15 }
  },
  sausage(random) {
    const long = between(random, 4, 19)
    return { ask: 'How many sausages long is the sausage dog, from nose to tail?', picture: { t: 'sausage', long }, input: { t: 'number', unit: 'sausages' }, answer: long, scale: { plain: Math.max(3, long * 0.6) }, truth: `${long} sausages`, why: 'The dog agreed to help us measure.', seconds: 15 }
  },
  tower(random) {
    const lean = between(random, 4, 42)
    return { ask: 'How many degrees does this tower lean?', picture: { t: 'tower', lean }, input: { t: 'number', unit: 'degrees' }, answer: lean, scale: { plain: 18 }, truth: `${lean} degrees`, why: 'The one in Pisa leans about 4 degrees.', seconds: 15 }
  },
  glass(random) {
    const [words, answer] = pick(random, PARTS)
    return { ask: `Fill ${words} of the glass.`, picture: { t: 'glass' }, answer, truth: words[0]!.toUpperCase() + words.slice(1), ...SLIDE }
  },
  bread(random) {
    const [words, answer] = pick(random, PARTS)
    return { ask: `Cut the bread: ${words} on the left of the knife.`, picture: { t: 'bread' }, answer, truth: words[0]!.toUpperCase() + words.slice(1), ...SLIDE }
  },
  rope(random) {
    const to = pick(random, [60, 300, 500, 800, 1000, 7000]), at = Math.round(to * between(random, 8, 92) / 100), who = pick(random, ['sheep', 'duck', 'pig', 'penguin', 'chicken'] as const)
    return { ask: `Put the ${who} on ${at}.`, picture: { t: 'rope', to, who }, answer: at / to * 100, truth: `${at} of ${to}`, ...SLIDE }
  }
}
export const eye = (random: Random): Draft => {
  const key = pick(random, Object.keys(EYES))
  return { ...EYES[key]!(random), key: 'eye.' + key }
}

export function clock(random: Random): Draft {
  const target = between(random, 5, 16), on = random() < 0.6
  return {
    ask: `Stop after exactly ${target} seconds.`, picture: { t: 'noise', on }, input: { t: 'stop' }, answer: target, scale: { plain: Math.max(2.5, target * 0.4) },
    truth: `${target} seconds`, why: on ? 'Those numbers were no help at all. Sorry.' : undefined, seconds: Math.ceil(target * 1.6 + 4)
  }
}
