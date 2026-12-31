export interface Isle { name: string; x: number; y: number; group: number; lagoon?: boolean }

/** The chart is 1000 by 600. An upright phone shows it with x and y swapped. */
export const WIDTH = 1000
export const HEIGHT = 600

/** Holding all four islands of a group pays extra. */
export const GROUPS = [
  { name: 'Champagne Cays', ink: '#ffcf21' },
  { name: 'Powder Keys', ink: '#ff8a5c' },
  { name: 'Siren Shoals', ink: '#7be0d2' },
  { name: 'Midnight Isles', ink: '#c9a6ff' },
  { name: 'Hangover Bay', ink: '#a8dc6a' }
]

export const ISLES: Isle[] = [
  { name: 'Cork', x: 95, y: 92, group: 0 },
  { name: 'Fizz', x: 290, y: 76, group: 0 },
  { name: 'Magnum', x: 118, y: 232, group: 0 },
  { name: 'Coupe', x: 312, y: 218, group: 0 },
  { name: 'Fuse', x: 88, y: 378, group: 1 },
  { name: 'Rocket', x: 292, y: 362, group: 1 },
  { name: 'Banger', x: 116, y: 518, group: 1 },
  { name: 'Sparkler', x: 314, y: 508, group: 1 },
  { name: 'Lullaby', x: 498, y: 90, group: 2 },
  { name: 'Siren Rock', x: 512, y: 234, group: 2, lagoon: true },
  { name: 'Pearl Lagoon', x: 490, y: 376, group: 2, lagoon: true },
  { name: 'Fishtail', x: 506, y: 518, group: 2 },
  { name: 'Quarter To', x: 702, y: 78, group: 3 },
  { name: 'Countdown', x: 900, y: 94, group: 3 },
  { name: 'Last Minute', x: 694, y: 222, group: 3 },
  { name: 'Twelve Bells', x: 884, y: 238, group: 3 },
  { name: 'Cold Pizza', x: 708, y: 368, group: 4 },
  { name: 'Aspirin', x: 906, y: 384, group: 4 },
  { name: 'Headache', x: 690, y: 512, group: 4 },
  { name: 'Long Nap', x: 886, y: 522, group: 4 }
]

export const LANES: [number, number][] = [
  [0, 1], [0, 2], [1, 3], [2, 3],
  [4, 5], [4, 6], [5, 7], [6, 7],
  [8, 9], [9, 10], [10, 11],
  [12, 13], [12, 14], [13, 15], [14, 15],
  [16, 17], [16, 18], [17, 19], [18, 19],
  [2, 4], [3, 5], [1, 8], [3, 9], [5, 10], [7, 11],
  [8, 12], [9, 14], [10, 16], [11, 18], [14, 16], [15, 17]
]

export const NEAR: number[][] = ISLES.map((_, i) => LANES.filter(lane => lane.includes(i)).map(([a, b]) => a === i ? b : a))
export const groupIsles = (group: number) => ISLES.flatMap((isle, i) => isle.group === group ? [i] : [])
