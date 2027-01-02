import type { Game } from '../types'

export const evosim: Game = {
  slug: 'evosim',
  since: '2025-12-30',
  title: 'EvoSim: Nodes',
  label: 'EvoSim',
  what: 'Evolution lab',
  tagline: 'Design a swimmer, let it evolve',
  description: 'Build a microscopic swimmer, release it and watch its descendants change. Reshape eight habitats, trace every lineage, or race another player’s design in the arena.',
  together: 'Share one ocean, or race two designs in a two-minute arena. Pick which inside the game.',
  categories: ['simulation', 'strategy'],
  minPlayers: 1,
  maxPlayers: 4,
  minutes: null,
  company: 'Solo or online',
  plays: ['tv', 'touch', 'mouse'],
  room: { code: /^EVO-[A-F0-9]{5}$/, example: 'EVO-3F0A9', from: 2 },
  controls: [
    { key: 'Tap / Drag', action: 'Inspect life or pan the ocean' },
    { key: 'Wheel / + −', action: 'Zoom' },
    { key: 'P / . / H', action: 'Pause, step or hide interface' },
    { key: 'Play tab', action: 'Change mode or open a room' }
  ],
  ground: '#0b6f78',
  on: 'paper'
}
