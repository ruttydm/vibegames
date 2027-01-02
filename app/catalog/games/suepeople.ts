import type { Game } from '../types'

export const suepeople: Game = {
  slug: 'suepeople',
  since: '2027-01-02',
  title: 'Move Fast, Sue People',
  label: 'Sue People',
  what: 'Startup rivalry strategy',
  tagline: 'Two startups, one city, no manners',
  description: 'Build a startup right next to somebody else’s. Every feature is a room in your office, and customers walk to whoever suits them best. So lower your price, break into their office at night and copy the whiteboard, send robots, and take them to court with a folder that may be empty. After one year, the company that is worth the most wins.',
  together: 'Two startups in one city, a laptop each. Build what people want, copy the rest at night, and bluff each other in court.',
  categories: ['strategy', 'simulation'],
  minPlayers: 1,
  maxPlayers: 2,
  minutes: [13, 25],
  company: 'Solo or one against one',
  plays: ['tv', 'keyboard', 'mouse', 'touch'],
  room: { prefix: 'SUE' },
  controls: [
    { key: 'Mouse', action: 'Pick a feature, put the room in your office, drag your guards' },
    { key: 'R', action: 'Turn the room in your hand' },
    { key: 'W A S D / Arrow Keys', action: 'Sneak through an office at night, or hold the mouse' },
    { key: 'Shift', action: 'Run. It is louder, and it leaves footprints' },
    { key: 'P / Escape', action: 'Pause' }
  ],
  ground: '#6d4ee6',
  on: 'paper'
}
