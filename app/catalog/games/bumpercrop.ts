import type { Game } from '../types'

export const bumpercrop: Game = {
  slug: 'bumpercrop',
  since: '2027-01-02',
  title: 'Bumper Crop',
  label: 'Bumper Crop',
  what: 'Aim-and-shoot fruit duel',
  tagline: 'Two animals, one field of fruit',
  description: 'You and a friend share one field. Drag an arrow from your animal, let go, and you both shoot off at the same moment: bounce off the hay bales, eat the fruit, knock down the rosettes. Hit each other and the top of your pile flies off. First to three rounds wins, and the next one is a tap away.',
  together: 'Two animals, one field of fruit. You both aim, you both shoot at the same moment, and every crash costs you the top of your pile. First to three rounds.',
  categories: ['arcade', 'classic'],
  minPlayers: 1,
  maxPlayers: 2,
  minutes: [2, 5],
  company: 'Solo, online or side by side',
  plays: ['tv', 'keyboard', 'touch', 'mouse'],
  room: { prefix: 'CROP' },
  controls: [
    { key: 'Drag', action: 'Point the arrow from your animal to where it should go, and let go' },
    { key: 'Arrow Keys / Enter', action: 'Turn the arrow, make it longer or shorter, and shoot' },
    { key: 'A D W S / Space', action: 'The same for the second player on one computer' },
    { key: 'P / Escape', action: 'Pause' }
  ],
  ground: '#2b62c9',
  on: 'paper'
}
