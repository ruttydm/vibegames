import type { Game } from '../types'

export const heavystarch: Game = {
  slug: 'heavystarch',
  since: '2027-01-01',
  title: 'Heavy Starch',
  label: 'Heavy Starch',
  what: 'Walking war machines',
  tagline: 'Two potatoes, two laptops, one TV',
  description: 'You are a potato inside a walking war machine. Shovel coal, load shells and dodge what comes at you on the TV. Fight your brother for the driveway, then weld your two halves back together against the county.',
  together: 'Two laptops and a TV. Duel inside two halves of one war machine, then join them against the county.',
  categories: ['strategy', 'shooter', 'party'],
  minPlayers: 1,
  maxPlayers: 2,
  minutes: [15, 25],
  company: 'Solo or two laptops and a TV',
  plays: ['tv', 'keyboard', 'touch'],
  room: { prefix: 'SPUD', window: true },
  controls: [
    { key: 'Arrow Keys / WASD', action: 'Walk and climb; down on a trapdoor to drop' },
    { key: 'E', action: 'Pick up and load; hold it at a lever, the cannon or a fire' },
    { key: 'Space', action: 'Jump; on the jump pad the whole machine jumps' },
    { key: 'F', action: 'Throw what you carry, also through the hatch' },
    { key: 'Tab', action: 'Without a TV: make the outside view big' },
    { key: 'P / Escape', action: 'Pause' }
  ],
  ground: '#e58a1f',
  on: 'ink'
}
