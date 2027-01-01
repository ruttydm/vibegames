import { between, CAST, pick, PLACES, shuffle, type Kind, type Place, type Random, type Thing } from './cast'
import type { Draft } from './question'
import { calm, choice, settle, stacked } from './scenes'

interface Slip {
  in: Place[]
  text: string
  /** What has to be in the picture, for the mistake and for anybody to believe it */
  needs: Kind[]
  /** Makes the mistake. Gives back what to point at, or nothing when there was no room. */
  make: (things: Thing[], random: Random, place: Place) => Thing | undefined
}
const the = (things: Thing[], kind: Kind) => things.find(({ k }) => k === kind)!
const change = (kind: Kind, more: Partial<Thing>) => (things: Thing[]) => Object.assign(the(things, kind), more)
/** Nobody can miss it: in front of everything else. */
const huge = (kind: Kind, size: number) => (things: Thing[]) => {
  const thing = Object.assign(the(things, kind), { y: 234, s: size })
  thing.x = Math.min(318 - CAST[kind].w * size / 2, Math.max(2 + CAST[kind].w * size / 2, thing.x))
  things.push(...things.splice(things.indexOf(thing), 1))
  return thing
}
const put = (things: Thing[], thing: Thing) => {
  things.push(thing)
  return thing
}
const join = (kind: Kind) => (things: Thing[], random: Random, place: Place) => settle(things, place, kind, random)
/** Sets this kind down where it has no business. */
const astray = (kind: Kind, low: number, high: number, size = 1) => (things: Thing[], random: Random) => {
  const half = CAST[kind].w * size / 2
  let best: Thing | undefined, least = Infinity
  for (let tries = 0; tries < 80; tries++) {
    const thing: Thing = { k: kind, x: half + 4 + random() * (312 - 2 * half), y: between(random, low, high), s: size, f: random() < 0.5, c: 0 }
    const near = things.reduce((sum, { x, y, s, k }) => sum + Number(Math.abs(x - thing.x) < half + CAST[k].w * s / 2 && thing.y > y - CAST[k].h * s && y > thing.y - CAST[kind].h * size), 0)
    if (near < least) [best, least] = [thing, near]
  }
  return put(things, best!)
}
const perched = (kind: Kind, host: Kind, up: number, size = 1) => (things: Thing[]) => {
  const { x, y, s } = the(things, host)
  return put(things, { k: kind, x, y: y - up * s, s: size, c: 5 })
}

/** Everything that can be wrong. Each must be false in every picture where it was not made. */
export const SLIPS: Slip[] = [
  { in: ['farm', 'beach', 'town'], text: 'There are two suns', needs: ['sun'], make: join('sun') },
  { in: ['snow'], text: 'There are two moons', needs: ['moon'], make: join('moon') },
  { in: ['farm', 'beach', 'town'], text: 'The sun is blue', needs: ['sun'], make: change('sun', { odd: 'blue' }) },
  { in: ['snow'], text: 'The moon is green', needs: ['moon'], make: change('moon', { odd: 'blue' }) },
  { in: ['farm'], text: 'The cow has six legs', needs: ['cow'], make: change('cow', { odd: 'legs' }) },
  { in: ['farm'], text: 'The pig has wings', needs: ['pig'], make: change('pig', { odd: 'wings' }) },
  { in: ['farm'], text: 'The farmer has two heads', needs: ['farmer'], make: change('farmer', { odd: 'heads' }) },
  { in: ['beach', 'town', 'snow'], text: 'Somebody has two heads', needs: ['person'], make: change('person', { odd: 'heads' }) },
  { in: ['deep'], text: 'The diver has two heads', needs: ['diver'], make: change('diver', { odd: 'heads' }) },
  { in: ['snow'], text: 'The snowman has two heads', needs: ['snowman'], make: change('snowman', { odd: 'heads' }) },
  { in: ['farm'], text: 'A duck is driving the tractor', needs: ['tractor'], make: change('tractor', { odd: 'duck' }) },
  { in: ['farm'], text: 'The tractor has square wheels', needs: ['tractor'], make: change('tractor', { odd: 'wheels' }) },
  { in: ['town'], text: 'The car has square wheels', needs: ['car'], make: change('car', { odd: 'wheels' }) },
  { in: ['town'], text: 'The bus has no wheels', needs: ['bus'], make: change('bus', { odd: 'wheels' }) },
  { in: ['town'], text: 'The traffic light has a blue light', needs: ['signal'], make: change('signal', { odd: 'blue' }) },
  { in: ['farm', 'town'], text: 'The tree is upside down', needs: ['tree'], make: change('tree', { u: true }) },
  { in: ['beach'], text: 'The palm tree is upside down', needs: ['palm'], make: change('palm', { u: true }) },
  { in: ['snow'], text: 'The pine tree is upside down', needs: ['pine'], make: change('pine', { u: true }) },
  { in: ['town'], text: 'The house is upside down', needs: ['house'], make: change('house', { u: true }) },
  { in: ['beach'], text: 'The umbrella stands on its head', needs: ['umbrella'], make: change('umbrella', { u: true }) },
  { in: ['deep'], text: 'The submarine floats upside down', needs: ['submarine'], make: change('submarine', { u: true }) },
  { in: ['farm'], text: 'The chicken is bigger than the cow', needs: ['chicken', 'cow'], make: huge('chicken', 4.2) },
  { in: ['town'], text: 'The dog is bigger than the bus', needs: ['dog', 'bus'], make: huge('dog', 3.4) },
  { in: ['beach'], text: 'The crab is bigger than the boat', needs: ['crab', 'boat'], make: huge('crab', 4) },
  { in: ['deep'], text: 'The crab is bigger than the octopus', needs: ['crab', 'octopus'], make: huge('crab', 4) },
  { in: ['farm', 'town'], text: 'A fish is sitting in the tree', needs: ['tree'], make: perched('fish', 'tree', 24) },
  { in: ['farm'], text: 'The cow is standing on the barn', needs: ['barn', 'cow'], make: (things) => {
    const barn = the(things, 'barn'), cow = the(things, 'cow')
    things.push(...things.splice(things.indexOf(cow), 1))
    return Object.assign(cow, { x: barn.x, y: barn.y - 51 * barn.s, s: 0.8 })
  } },
  { in: ['farm'], text: 'A sheep is hanging between the clouds', needs: ['cloud'], make: astray('sheep', 40, 76) },
  { in: ['snow'], text: 'A penguin is flying in the sky', needs: ['cloud'], make: astray('penguin', 36, 74) },
  { in: ['farm', 'town'], text: 'A cloud is lying on the ground', needs: ['cloud'], make: astray('cloud', 150, 228) },
  { in: ['farm'], text: 'One of the animals is a penguin', needs: ['cow'], make: join('penguin') },
  { in: ['beach'], text: 'A snowman is sunbathing', needs: ['person'], make: join('snowman') },
  { in: ['beach'], text: 'A cow is swimming in the sea', needs: ['boat'], make: astray('cow', 112, 134, 0.8) },
  { in: ['beach'], text: 'A boat is sailing on the sand', needs: ['palm'], make: astray('boat', 190, 228, 1.2) },
  { in: ['beach'], text: 'A car is parked in the sea', needs: ['boat'], make: astray('car', 108, 134, 0.9) },
  { in: ['town'], text: 'A boat is sailing down the street', needs: ['house'], make: astray('boat', 184, 196, 1.1) },
  { in: ['town'], text: 'A shark is swimming down the street', needs: ['house'], make: astray('shark', 184, 196) },
  { in: ['snow'], text: 'A palm tree is growing in the snow', needs: ['pine'], make: join('palm') },
  { in: ['snow'], text: 'There is a crab in the snow', needs: ['igloo'], make: join('crab') },
  { in: ['snow'], text: 'There is a beach umbrella in the snow', needs: ['igloo'], make: join('umbrella') },
  { in: ['deep'], text: 'A bird is flying under water', needs: ['fish'], make: astray('bird', 50, 170, 1.5) },
  { in: ['deep'], text: 'A cat is swimming with the fish', needs: ['fish'], make: astray('cat', 60, 170, 1.2) },
  { in: ['deep'], text: 'A tree is growing on the sea bed', needs: ['weed'], make: join('tree') },
  { in: ['deep'], text: 'The sun is shining under water', needs: ['fish'], make: astray('sun', 50, 180, 0.9) },
  { in: ['deep'], text: 'A car is parked on the sea bed', needs: ['weed'], make: join('car') }
]

export function wrong(random: Random, place = pick(random, PLACES), slip = pick(random, SLIPS.filter(slip => slip.in.includes(place)))): Draft {
  for (;;) {
    const things = calm(random, place, slip.needs)
    // A few more of the same, or the odd one stands alone.
    for (const kind of place === 'deep' ? ['fish', 'fish', 'fish', 'fish', 'weed'] as const : place === 'snow' ? ['penguin', 'penguin', 'penguin'] as const : place === 'farm' ? ['sheep', 'sheep', 'pig', 'flower'] as const : ['bird', 'bird'] as const) {
      if (!(kind === 'pig' && slip.needs.includes('pig'))) settle(things, place, kind, random)
    }
    if (!slip.needs.every(kind => things.some(({ k }) => k === kind))) continue
    stacked(things)
    const odd = slip.make(things, random, place), has = (kind: Kind) => things.some(({ k }) => k === kind)
    const lies = SLIPS.filter(other => other !== slip && other.in.includes(place) && other.needs.every(has)).map(({ text }) => text)
    if (!odd || lies.length < 3) continue
    const picture = { t: 'scene' as const, place, things }
    return {
      look: { picture, seconds: 6, hint: 'Something is wrong here.' }, ask: 'What was wrong in the picture?', ...choice(random, slip.text, shuffle(random, lies).slice(0, 3)),
      truth: slip.text, after: { picture, marks: [things.indexOf(odd)] }, seconds: 15
    }
  }
}
