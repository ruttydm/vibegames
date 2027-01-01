import type { Figure, Option } from './figures'

export type Level = 1 | 2 | 3
export const PAPERS = {
  patterns: { title: 'Patterns', line: 'Find the rule behind the signs, then finish the picture.', short: 'seeing the rule', ground: '#d92b1e', on: 'paper' },
  numbers: { title: 'Numbers', line: 'Series, sums and bricks. No calculator, and we can see you.', short: 'numbers', ground: '#14508c', on: 'paper' },
  space: { title: 'Space', line: 'Turn it, fold it and stack it, all in your head.', short: 'thinking in 3D', ground: '#4fc06a', on: 'ink' },
  memory: { title: 'Memory', line: 'Look well. It disappears before the question comes.', short: 'remembering', ground: '#4a1c9c', on: 'paper' },
  words: { title: 'Words', line: 'Pairs, codes and a bit of logic.', short: 'words', ground: '#ff9ccb', on: 'ink' },
  knowledge: { title: 'Knowledge', line: 'Things you learned once. Were you listening?', short: 'knowing things', ground: '#f58220', on: 'ink' }
} as const
export type Paper = keyof typeof PAPERS
export const ORDER: Paper[] = ['patterns', 'words', 'memory', 'numbers', 'knowledge', 'space']

/** A question as its paper writes it. The server keeps `answer` and `why` until the time is up. */
export interface Draft {
  ask: string
  figure?: Figure
  /** Shown first, and gone when the question comes */
  study?: { figure: Figure; seconds: number; ask: string }
  options: Option[]
  answer: number
  why: string
  /** Keeps the same question out of the next test */
  key?: string
}
export interface Question extends Draft { paper: Paper; level: Level; seconds: number }
