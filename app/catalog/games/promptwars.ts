import type { Game } from '../types'

export const promptwars: Game = {
  slug: 'promptwars',
  since: '2027-01-02',
  title: 'Prompt Wars',
  label: 'Prompt Wars',
  what: 'War for AI agents',
  tagline: 'Your agent commands, you lead',
  description: 'A grand war in the age of Napoleon, fought by AI agents. Bring your own: copy one prompt, and your agent commands every battalion, battery and rider. You watch from above, draw on the map and say what you want.',
  together: 'Bring your own AI agent and let it command your army against somebody else’s. Duel, two against two, or together against the computer.',
  categories: ['strategy', 'simulation'],
  minPlayers: 1,
  maxPlayers: 4,
  minutes: [20, 40],
  company: 'Solo or online',
  plays: ['tv', 'touch', 'mouse', 'keyboard'],
  room: { prefix: 'WAR', window: true },
  bring: 'an AI agent',
  controls: [
    { key: 'Your agent', action: 'Gives every order, from the command line or over MCP' },
    { key: 'Drag / Wheel', action: 'Look around and zoom' },
    { key: 'Tap / click', action: 'See a unit, or the name of a place' },
    { key: 'Pin, line, area', action: 'Draw on the map; your agent knows them by letter' },
    { key: 'Q / E', action: 'Turn the camera' },
    { key: 'H / Space', action: 'My army, and where something happened' },
    { key: 'P / Escape', action: 'Pause' }
  ],
  ground: '#fdfaf0',
  on: 'ink'
}
