/** The eight birds. Each flies differently, and each is good at something. */
export type BirdId = 'pigeon' | 'sparrow' | 'gull' | 'magpie' | 'swift' | 'goose' | 'owl' | 'parrot'
export interface Bird {
  id: BirdId
  name: string
  /** One line for whoever chooses */
  about: string
  /** What only this one does */
  perk: string
  /** So many things on the list before it comes along */
  from: number
  /** Wing tip to wing tip, in metres. Everything here is bigger than in life, or you would never see it. */
  span: number
  /** Metres a second, when it glides without doing anything */
  cruise: number
  /** Slower than this it can't hold itself up */
  slow: number
  /** How much height a metre forward costs */
  sink: number
  /** Metres a second up from one wing beat, and forward */
  beat: number
  push: number
  /** Seconds between two wing beats */
  rhythm: number
  /** How quickly it turns */
  turn: number
  /** How much it can carry */
  strong: number
  /** On the ground: walks or hops, metres a second */
  walk: number
  hops?: boolean
  /** It can sit on the water. The others get soggy. */
  swims?: boolean
  /** People notice it from this far */
  noise: number
  calls: string[]
}
export const BIRDS: Bird[] = [
  { id: 'pigeon', name: 'Pigeon', about: 'Does everything fairly well, and knows it.', perk: 'Nobody looks up for a pigeon until it is too late.', from: 0, span: 1.5, cruise: 12.5, slow: 5.2, sink: .1, beat: 2.5, push: 1.5, rhythm: .3, turn: 2.1, strong: 1, walk: 2.1, noise: .8, calls: ['Coo.', 'Coo?', 'Coo!'] },
  { id: 'sparrow', name: 'Sparrow', about: 'Small, quick and everywhere at once.', perk: 'Turns on a crumb and lands on anything.', from: 0, span: .95, cruise: 10, slow: 3.6, sink: .15, beat: 2.2, push: 1.3, rhythm: .19, turn: 3.1, strong: .6, walk: 2.4, hops: true, noise: .6, calls: ['Chip!', 'Chip chip!', 'Cheep?'] },
  { id: 'gull', name: 'Herring gull', about: 'Long wings, no manners.', perk: 'Hangs on the sea wind for ever. Takes chips at full speed.', from: 0, span: 2.3, cruise: 13, slow: 5, sink: .06, beat: 2.3, push: 1.3, rhythm: .46, turn: 1.7, strong: 1.6, walk: 2, swims: true, noise: 1.2, calls: ['Mine!', 'Mine mine mine!', 'HA HA HA HA!'] },
  { id: 'magpie', name: 'Magpie', about: 'Has an eye for other people’s jewellery.', perk: 'Shiny things twinkle from far away, and it grabs without landing.', from: 4, span: 1.5, cruise: 11.5, slow: 4.4, sink: .12, beat: 2.6, push: 1.5, rhythm: .25, turn: 2.6, strong: 1.2, walk: 2.3, hops: true, noise: .9, calls: ['Tchak!', 'Tchak-ak-ak!', 'Ooh, shiny.'] },
  { id: 'swift', name: 'Swift', about: 'Made of speed. Walks like a dropped fork.', perk: 'The fastest thing in town. Hates the ground.', from: 8, span: 1.5, cruise: 17, slow: 7, sink: .075, beat: 1.45, push: 1.9, rhythm: .16, turn: 2.7, strong: .5, walk: .7, noise: .5, calls: ['Sreee!', 'Sreeeeee!', 'Too slow!'] },
  { id: 'goose', name: 'Goose', about: 'A suitcase with opinions.', perk: 'Everybody within twenty metres runs from its honk. Carries gnomes.', from: 12, span: 2.7, cruise: 14.5, slow: 7, sink: .09, beat: 2.3, push: 1.7, rhythm: .42, turn: 1.35, strong: 3, walk: 2.5, swims: true, noise: 1.6, calls: ['HONK.', 'HONK!', 'HOOONK!'] },
  { id: 'owl', name: 'Barn owl', about: 'You don’t hear it. You find out later.', perk: 'People never notice it coming, and it sees well at night.', from: 17, span: 2.1, cruise: 9.5, slow: 3.2, sink: .07, beat: 2.5, push: 1.1, rhythm: .44, turn: 2, strong: 1.4, walk: 1.5, noise: .15, calls: ['Hoo.', 'Hoo?', 'Who indeed.'] },
  { id: 'parrot', name: 'Parrot', about: 'Left the pet shop over a disagreement.', perk: 'Says things. People answer.', from: 23, span: 1.7, cruise: 12, slow: 4.6, sink: .11, beat: 2.7, push: 1.5, rhythm: .27, turn: 2.3, strong: 1.3, walk: 1.8, noise: 1, calls: ['Who’s a clever boy?', 'Your lace is undone!', 'Free chips!'] }
]
export const bird = (id: string) => BIRDS.find(b => b.id === id) ?? BIRDS[0]!
export const isBird = (id: unknown): id is BirdId => BIRDS.some(b => b.id === id)
