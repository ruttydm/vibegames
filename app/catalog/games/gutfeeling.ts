import type { Game } from '../types'

export const gutfeeling: Game = {
  slug: 'gutfeeling',
  since: '2027-01-02',
  title: 'Gut Feeling',
  label: 'Gut Feeling',
  what: 'Guessing party',
  tagline: 'Trivia for people who know nothing',
  description: 'A party quiz where you don’t have to know anything. Look at a farm for five seconds and say how many sheep there were, or how many spots were on the cow. Find the second sun, stop after exactly eleven seconds, guess how many bathrooms a palace has. Close is good enough, and way off is funnier.',
  together: 'Up to twelve people guess the same sheep, seconds and strange numbers. Nobody has to know anything, and the closest guess gets the most.',
  categories: ['quiz', 'party'],
  minPlayers: 1,
  maxPlayers: 12,
  minutes: [4, 7],
  company: 'Solo, online or in one room',
  plays: ['tv', 'keyboard', 'touch', 'mouse'],
  room: { prefix: 'GUT' },
  controls: [
    { key: 'Tap / 0–9', action: 'Type your guess, or choose an answer' },
    { key: 'Drag / Arrow Keys', action: 'Pour, cut and put things in their place' },
    { key: 'Space', action: 'Stop the clock in your head' },
    { key: 'TV or laptop', action: 'Shows the pictures, the questions and the scores' },
    { key: 'P / Escape', action: 'Pause, for whoever leads the game' }
  ],
  ground: '#ff7d6b',
  on: 'ink'
}
