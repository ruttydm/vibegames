export interface Vec {
  x: number
  y: number
}

/** World units are quarter metres. */
export const METRES = 0.25
export const MOON_GRAVITY = 1.625

export interface Body {
  id: string
  name: string
  /** m/s² at the surface */
  gravity: number
  /** World units */
  radius: number
  /** How tightly the hills are packed, how high they rise and how few craters there are */
  scale: number
  relief: number
  smooth: number
  sky: string
  far: string
  ground: string
  line: string
  crater: string
  stars: boolean
  pads: [string, string, string, string, string]
}

export interface Lander {
  name: string
  about: string
  mass: number
  /** Thrust compared with its weight on the Moon */
  power: number
  fuel: number
  hull: number
  turn: number
  ink: string
}

export interface Pad extends Vec {
  name: string
  angle: number
  /** Half the width of the deck */
  half: number
  /** Distance from the centre of the body to the deck */
  deck: number
}

export const LANDERS: Lander[] = [
  { name: 'Scout', about: 'Light and nimble, small tank', mass: 650, power: 2.9, fuel: 75, hull: 70, turn: 3.1, ink: '#4a9dff' },
  { name: 'Standard', about: 'Forgiving all-rounder', mass: 1000, power: 2.55, fuel: 110, hull: 100, turn: 2.35, ink: '#fdfaf0' },
  { name: 'Heavy', about: 'Thick hull, slow to turn', mass: 1600, power: 2.25, fuel: 165, hull: 160, turn: 1.55, ink: '#ffb02e' },
  { name: 'Interceptor', about: 'Strongest engine', mass: 820, power: 3.15, fuel: 90, hull: 85, turn: 2.85, ink: '#ff5a45' }
]

export const BODIES: Body[] = [
  {
    id: 'moon', name: 'Moon', gravity: MOON_GRAVITY, radius: 4200, scale: 1, relief: 1, smooth: 0.28, stars: true,
    sky: '#151a2e', far: '#343a50', ground: '#a9a595', line: '#eee8d4', crater: '#7d796b',
    pads: ['Tranquility', 'Hadley', 'Kepler', 'Tycho', 'Faraday']
  },
  {
    id: 'mars', name: 'Mars', gravity: 3.721, radius: 5800, scale: 0.82, relief: 1.18, smooth: 0.34, stars: false,
    sky: '#f0b98a', far: '#dc8f62', ground: '#b4512c', line: '#7a2f18', crater: '#8f3c1f',
    pads: ['Ares Vallis', 'Elysium', 'Gale', 'Utopia', 'Noctis']
  },
  {
    id: 'mercury', name: 'Mercury', gravity: 3.7, radius: 5000, scale: 1.16, relief: 0.92, smooth: 0.18, stars: true,
    sky: '#241f25', far: '#4b4143', ground: '#bda98b', line: '#f6e9cb', crater: '#8c7b63',
    pads: ['Caloris', 'Tolstoj', 'Borealis', 'Discovery', 'Kuiper']
  },
  {
    id: 'europa', name: 'Europa', gravity: 1.315, radius: 3800, scale: 1.45, relief: 0.58, smooth: 0.52, stars: true,
    sky: '#12304a', far: '#2c5674', ground: '#dfe6df', line: '#ffffff', crater: '#c08a6a',
    pads: ['Conamara', 'Minos', 'Pwyll', 'Tara', 'Cadmus']
  },
  {
    id: 'titan', name: 'Titan', gravity: 1.352, radius: 4400, scale: 0.9, relief: 0.84, smooth: 0.48, stars: false,
    sky: '#e3a63a', far: '#bd7f26', ground: '#6d4a1f', line: '#3d2810', crater: '#553817',
    pads: ['Shangri-La', 'Xanadu', 'Adiri', 'Belet', 'Hotei']
  },
  {
    id: 'ganymede', name: 'Ganymede', gravity: 1.428, radius: 4600, scale: 1.05, relief: 0.78, smooth: 0.36, stars: true,
    sky: '#1d2233', far: '#3f4660', ground: '#94876f', line: '#e2d6bb', crater: '#6c614e',
    pads: ['Galileo', 'Uruk', 'Marius', 'Nicholson', 'Sippar']
  },
  {
    id: 'enceladus', name: 'Enceladus', gravity: 0.113, radius: 1100, scale: 2.1, relief: 0.48, smooth: 0.55, stars: true,
    sky: '#0b3a52', far: '#1d6483', ground: '#e8f4f6', line: '#ffffff', crater: '#a9ccd6',
    pads: ['Damascus', 'Cairo', 'Alexandria', 'Baghdad', 'Tiger']
  },
  {
    id: 'ceres', name: 'Ceres', gravity: 0.284, radius: 1600, scale: 1.65, relief: 0.7, smooth: 0.4, stars: true,
    sky: '#1c1a24', far: '#3b3845', ground: '#77727a', line: '#c9c3c6', crater: '#565159',
    pads: ['Occator', 'Ahuna', 'Kerwan', 'Dantu', 'Haulani']
  },
  {
    id: 'pluto', name: 'Pluto', gravity: 0.62, radius: 2500, scale: 1.25, relief: 0.68, smooth: 0.46, stars: true,
    sky: '#2a2144', far: '#51406c', ground: '#dab394', line: '#fbe3cf', crater: '#ab7f6b',
    pads: ['Sputnik', 'Tombaugh', 'Burney', 'Lowell', 'Voyager']
  }
]
