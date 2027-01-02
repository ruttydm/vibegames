import type { Game } from '../types'

export const whereonearth: Game = {
  slug: 'whereonearth',
  since: '2027-01-02',
  title: 'Where on Earth',
  label: 'Where on Earth',
  what: 'Map and flag quiz',
  tagline: 'The whole world, and everyone lost in it',
  description: 'Find countries by their place, their shape or a flag that opens piece by piece. Recognise a city by its rivers and streets, drop capitals on the map and send a rival a postcard from a country they won’t find. The questions follow what you know, so a beginner can beat a teacher. Alone, you travel around the world on three tickets.',
  together: 'Up to eight people on one map: countries, flags, capitals and cities from above. Everybody plays at their own level, and sends the others postcards.',
  categories: ['quiz', 'party'],
  minPlayers: 1,
  maxPlayers: 8,
  minutes: [4, 8],
  company: 'Solo, online or in one room',
  plays: ['tv', 'keyboard', 'touch', 'mouse'],
  room: { prefix: 'MAP' },
  controls: [
    { key: 'Tap / 1–8', action: 'Choose a name, a flag or a country on the map' },
    { key: 'Drag, pinch / Arrow Keys, + −', action: 'Move the map and come closer' },
    { key: 'Enter', action: 'Pick what is in the middle, and press again to confirm' },
    { key: 'Stamp / S', action: 'Sure of it? Double the points, or lose some' },
    { key: 'P / Escape', action: 'Pause, for whoever leads the game' }
  ],
  ground: '#4aa8d8',
  on: 'ink'
}
