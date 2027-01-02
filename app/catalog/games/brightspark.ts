import type { Game } from '../types'

export const brightspark: Game = {
  slug: 'brightspark',
  since: '2027-01-01',
  title: 'Bright Spark',
  label: 'Bright Spark',
  what: 'IQ test',
  tagline: 'An IQ test for the whole room',
  description: 'An IQ test you can play with friends. Crack patterns, finish number series, fold paper in your head and dig up what you once knew. Fast answers earn more, and you can strike a match to double one. At the end, everyone lights up their own spot on the bell curve.',
  together: 'Up to twelve people take the same IQ test. Everyone answers on their own screen, and the fastest right answer earns the most.',
  categories: ['quiz', 'party'],
  minPlayers: 1,
  maxPlayers: 12,
  minutes: [4, 8],
  company: 'Solo, online or in one room',
  plays: ['tv', 'keyboard', 'touch', 'mouse'],
  room: { prefix: 'IQ' },
  controls: [
    { key: 'Tap / 1–6', action: 'Choose your answer. You get one try' },
    { key: 'Match / M', action: 'Strike a match first to double the points, or lose some' },
    { key: 'TV or laptop', action: 'Shows the questions, the answers and the scores' },
    { key: 'P / Escape', action: 'Pause, for whoever leads the test' }
  ],
  ground: '#7fd8be',
  on: 'ink'
}
