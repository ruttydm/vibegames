import type { Game } from '../types'

export const overthetop: Game = {
  slug: 'overthetop',
  since: '2027-01-02',
  title: 'Over the Top',
  label: 'Over the Top',
  what: 'Trench war strategy',
  tagline: 'Over by Christmas, they said',
  description: 'A war along one muddy line, from 1914 on. Dig in, build factories and barracks behind the front, and blow the whistle. For years the line will hardly move, whatever you throw at it. Then somebody invents the tank.',
  together: 'Two armies, up to six generals. Share a trench with your friends, or sit in the one across.',
  categories: ['strategy', 'simulation'],
  minPlayers: 1,
  maxPlayers: 6,
  minutes: [15, 25],
  company: 'Solo or online',
  plays: ['tv', 'touch', 'mouse', 'keyboard'],
  room: { prefix: 'TOP', window: true },
  controls: [
    { key: 'Tap / click', action: 'Pick a trench or a place to dig' },
    { key: 'Drag / Wheel', action: 'Look along the front, and zoom' },
    { key: '1 – 9', action: 'Train a squad' },
    { key: 'D / W / B', action: 'Dig, wire, barrage' },
    { key: 'Space', action: 'Blow the whistle: everyone in the front trench goes' },
    { key: 'T', action: 'Build behind the front' },
    { key: 'I', action: 'Ideas: what to invent next' },
    { key: 'P / Escape', action: 'Pause' }
  ],
  ground: '#cdb36a',
  on: 'ink'
}
