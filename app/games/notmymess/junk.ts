/** Everything that can fly through the street. Sizes are parts of a room's width. */
export const KINDS = {
  sneaker: { name: 'Sneaker', r: 0.13, mess: 1 },
  pizza: { name: 'Pizza', r: 0.13, mess: 1 },
  sock: { name: 'Sock', r: 0.11, mess: 1 },
  banana: { name: 'Banana', r: 0.12, mess: 1 },
  bear: { name: 'Teddy', r: 0.145, mess: 1 },
  cactus: { name: 'Cactus', r: 0.14, mess: 1 },
  bag: { name: 'Rubbish bag', r: 0.15, mess: 1 },
  duck: { name: 'Rubber duck', r: 0.12, mess: 1 },
  clock: { name: 'Alarm clock', r: 0.13, mess: 1 },
  cat: { name: 'Cat', r: 0.17, mess: 2 },
  gum: { name: 'Chewing gum', r: 0.11, mess: 1 },
  balloon: { name: 'Balloon', r: 0.15, mess: -3 }
} as const
export type Kind = keyof typeof KINDS
export const PLAIN = ['sneaker', 'pizza', 'sock', 'banana', 'bear', 'cactus', 'bag', 'duck'] as const satisfies Kind[]

/** One colour per room, from left to right */
export const INKS = ['#e8402f', '#2f7be0', '#ffcf21', '#21a366', '#a05be0', '#f58220', '#17a7ad', '#ff8fc0'] as const
/** The same rooms with the light off */
export const SHADES = ['#a82418', '#1c549f', '#d09e00', '#13744a', '#7038a6', '#b9590a', '#0e7479', '#cf5b90'] as const

export const ROUNDS = 3
export const TRUCK = -3
export const SKY = -4
/** Points: low is good. */
export const BIN = -1
export const RING = 3
export const SMASH = 3
export const LIFT = -1

/** What is new in each round, told before it starts */
export const NEWS: { icon: Kind | 'truck' | 'piano'; title: string; text: string }[][] = [
  [
    { icon: 'sneaker', title: 'Flick it out', text: 'Through the top of your phone, into somebody else’s room.' },
    { icon: 'truck', title: 'Hit the rubbish truck', text: 'Everything that lands in it takes 1 more off your mess.' },
    { icon: 'clock', title: 'Alarm clock', text: 'It rings for whoever has it: 3 extra mess.' }
  ],
  [
    { icon: 'cat', title: 'Cat', text: 'You can’t throw a cat. Stroke it until it leaves.' },
    { icon: 'gum', title: 'Chewing gum', text: 'It sticks to your junk. Throw it all in one go.' },
    { icon: 'balloon', title: 'Balloon', text: 'The only thing worth keeping: 3 off. Hold it, or it floats away.' }
  ],
  [
    { icon: 'piano', title: 'Piano', text: 'Stuck above two rooms. Both hold it and push, together.' },
    { icon: 'bag', title: 'Moving day', text: 'Everybody is throwing things out. It’s raining junk.' }
  ]
]
