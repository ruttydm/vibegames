import type { Game } from '../types'

export const whatgoesaround: Game = {
  slug: 'whatgoesaround',
  since: '2027-01-02',
  title: 'What Goes Around',
  label: 'Goes Around',
  what: 'Space war on real orbits',
  tagline: 'A space war with real orbits',
  description: 'Everybody gets a planet round the same sun. Build mines and ships, wait for the right moment and let gravity do the work: launch windows, fuel, slingshots and air brakes are all real. Send fleets, throw asteroids, and mind the ones that miss, because they come back. Hold every world to win.',
  together: 'Up to six players, each with a planet round the same sun. Real orbits, real fuel, and everything you throw comes back.',
  categories: ['strategy', 'simulation'],
  minPlayers: 1,
  maxPlayers: 6,
  minutes: [20, 35],
  company: 'Solo, online or in one room',
  plays: ['tv', 'touch', 'mouse'],
  room: { prefix: 'ORB' },
  controls: [
    { key: 'Tap / click', action: 'Pick a world, a fleet or a rock. Tap a world twice to look closer' },
    { key: 'Cheap / Fast', action: 'Let the autopilot find the way' },
    { key: 'Drag the ring', action: 'Choose where you meet your target' },
    { key: 'Drag the prices', action: 'Choose when you leave' },
    { key: 'Scroll / pinch', action: 'Zoom' },
    { key: 'H', action: 'Hurry: time runs faster when everybody wants it' },
    { key: 'P / Escape', action: 'Pause, for whoever leads the game' }
  ],
  ground: '#5c1a3c',
  on: 'paper'
}
