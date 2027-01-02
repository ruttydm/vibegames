/**
 * The people of Little Crumbing, their cars and their cats. Where somebody is depends on the clock only, so every screen and the
 * server agree without a word. What happens to them is a mood: for as long as it lasts their own clock stands still, and then they
 * go on from where they were.
 */
import { BANDSTAND, floor, ground, props, SHOPS, XS, ZS } from './land'
import { clamp, dice, mix, pick, turn } from './maths'
import type { Kind } from './rules'

export type Point = [x: number, z: number]
/** A round trip over the ground */
export interface Way { points: Point[]; ends: number[]; long: number }
export const way = (points: Point[]): Way => {
  const ends: number[] = []
  let long = 0
  points.forEach(([x, z], i) => {
    const [a, b] = points[(i + 1) % points.length]!
    ends.push(long += Math.hypot(a - x, b - z))
  })
  return { points, ends, long }
}
/** There and back again */
const walk = (...points: Point[]) => way([...points, ...points.slice(1, -1).reverse()])
export function along({ points, ends, long }: Way, far: number): { x: number; z: number; h: number } {
  const d = ((far % long) + long) % long
  let i = 0
  while (i < ends.length - 1 && ends[i]! < d) i++
  const [ax, az] = points[i]!, [bx, bz] = points[(i + 1) % points.length]!, from = i ? ends[i - 1]! : 0, k = (d - from) / (ends[i]! - from || 1)
  return { x: mix(ax, bx, k), z: mix(az, bz, k), h: Math.atan2(bx - ax, az - bz) }
}

export type Mind = 'hit' | 'rob' | 'scare' | 'look' | 'laugh' | 'smug' | 'what' | 'wave' | 'stop' | 'pounce' | 'hiss'
/** What is going on with somebody: [seconds lost so far, since, until, what, which way] */
export type Mood = [lost: number, since: number, until: number, what: Mind | '', side: number]
export const calm = (): Mood => [0, -9, -9, '', 1]
/** Their own clock */
const own = ([lost, since, until]: Mood, t: number) => t < since ? t - lost : t < until ? since - lost : t - lost - (until - since)
/** The mood after something new happens at `t`, for `long` seconds */
export const upset = (m: Mood, what: Mind, t: number, long: number, side = 1): Mood => {
  const lost = m[0] + Math.max(0, Math.min(t, m[2]) - Math.min(t, m[1]))
  return [lost, t, t + long, what, side]
}
export const feels = (m: Mood, t: number): Mind | '' => t >= m[1] && t < m[2] ? m[3] : ''

export type Stance = 'walk' | 'jog' | 'stand' | 'sit' | 'lie' | 'work'
export interface Person {
  id: number
  /** "the mayor", for the news */
  who: string
  way?: Way
  from: number
  pace: number
  /** Stops this often on a round, for this long */
  stops: number
  rest: number
  x: number
  y?: number
  z: number
  h: number
  stance: Stance
  size: number
  coat: string
  legs: string
  skin: string
  hair: string
  skirt?: boolean
  hat?: Kind
  holds?: Kind
  /** What they say when they are in the mood for it */
  says?: string[]
}
export const people: Person[] = []
const roll = dice(4711), some = <T>(list: readonly T[]) => pick(list, roll())
const COATS = ['#d92b1e', '#35508f', '#3f9a98', '#ffcf21', '#e9785c', '#6a4a5e', '#fdfaf0', '#2f7fd6', '#4f9a4c', '#f2b48a', '#151a2e'], LEGS = ['#2b3a6b', '#151a2e', '#5b4a42', '#8d8f99', '#35508f', '#7a4226'], SKINS = ['#f6cfae', '#eab58c', '#c98a5a', '#96602f', '#6b4226', '#f2c19a'], HAIRS = ['#2a2120', '#5b3a24', '#a8642c', '#e0b050', '#8d8f99', '#c9c3b2', '#151a2e']
const person = (who: string, more: Partial<Person>) => {
  const it: Person = { id: people.length, who, from: roll(0, 200), pace: roll(1.05, 1.5), stops: 3, rest: roll(1.5, 4), x: 0, z: 0, h: 0, stance: more.way ? 'walk' : 'stand', size: roll(.94, 1.08), coat: some(COATS), legs: some(LEGS), skin: some(SKINS), hair: some(HAIRS), skirt: roll() < .3, ...more }
  people.push(it)
  return it
}
/** Round a block, over the pavement */
const block = (c: number, r: number, back = roll() < .5, off = 6.5): Way => {
  const x0 = XS[c]! + off, x1 = XS[c + 1]! - off, z0 = ZS[r]! + off, z1 = ZS[r + 1]! - off, points: Point[] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
  return way(back ? points.reverse() : points)
}
const HANDS: (Kind | undefined)[] = ['chips', 'icecream', 'phone', 'sandwich', undefined, 'chips', 'phone', undefined], HATS: (Kind | undefined)[] = [undefined, 'cap', undefined, 'sunhat', undefined, 'glasses', undefined, 'cap']
let n = 0
for (const [c, r] of [[1, 1], [2, 1], [2, 1], [1, 1], [2, 0], [1, 2], [2, 2], [3, 1], [0, 2], [3, 0], [3, 2], [2, 1], [1, 2], [1, 0], [2, 2]] as const) {
  person(some(['a shopper', 'somebody in a hurry', 'a tourist', 'a local', 'somebody on the way to work']), { way: block(c, r), holds: HANDS[n % HANDS.length], hat: HATS[(n * 3) % HATS.length] })
  n++
}
// The square
person('the mayor', { way: walk([-46, -24], [-40, -20], [-29, -20], [-24, -12], [-29, -20], [-40, -20]), pace: 1, stops: 4, rest: 5, size: 1.06, coat: '#151a2e', legs: '#151a2e', skirt: false, hat: 'tophat', hair: '#c9c3b2', says: ['This is an outrage!', 'I shall write to myself about this!', 'Do you know who I am?', 'I voted for bird rights!'] })
for (let i = 0; i < 4; i++) person(['the greengrocer', 'the cheese seller', 'the baker', 'the fishmonger'][i]!, { x: -24 + (i % 2) * 6.2 + (i > 1 ? 6.2 : 0), z: i < 2 ? -7.9 : 3.4, h: i < 2 ? Math.PI : 0, coat: '#fdfaf0', says: ['Buy something or get off!', 'That’s my display!', 'Shoo! Shoo!'] })
for (let i = 0; i < 4; i++) person('somebody at the café', { x: -59 + (i % 2) * 4.4 + .95, z: i < 2 ? -2 : 3, h: -Math.PI / 2, stance: 'sit', holds: i % 2 ? 'croissant' : 'phone', hat: i === 1 ? 'glasses' : undefined, says: ['Waiter! There’s a bird in my… everything.', 'I ordered this without bird.'] })
person('the judge', { way: walk([-58, -24], [-52, -20.5], [-44, -24], [-30, -25]), coat: '#151a2e', legs: '#151a2e', hat: 'wig', hair: '#f6cfae', skirt: false, says: ['Order! ORDER!', 'Guilty!', 'I sentence you to be a chicken!'] })
// The park
person('the old lady', { x: -112, z: -45.2, h: Math.PI, stance: 'sit', hair: '#fdfaf0', coat: '#6a4a5e', holds: 'crust', says: ['Oh, aren’t you lovely.', 'There’s enough for everybody.', 'I knew your grandmother.'] })
for (const back of [false, true, false]) person(back ? 'somebody on a walk' : 'a jogger', { way: way((([[-131, -88], [-79, -88], [-79, -28], [-103, -28], [-105, 4], [-126, 4], [-131, -28]] as Point[]).slice()[back ? 'reverse' : 'slice']()) as Point[]), pace: back ? 1.2 : 3, stance: back ? 'walk' : 'jog', stops: back ? 4 : 1, rest: back ? 4 : 2, hat: back ? 'sunhat' : 'cap', says: back ? undefined : ['That’s going to ruin my time!', 'Not the new shoes!'] })
person('the conductor', { x: BANDSTAND.x, y: .9, z: BANDSTAND.z, h: Math.PI, stance: 'work', coat: '#151a2e', legs: '#151a2e', skirt: false, hair: '#c9c3b2', says: ['Pianissimo!', 'You’re flat!'] })
for (const [x, z, h] of [[-98, -24.6, 0], [-90.2, -62, -Math.PI / 2]] as const) person('somebody on a bench', { x, z, h: h + Math.PI, stance: 'sit', holds: some(['sandwich', 'icecream'] as Kind[]), hat: roll() < .5 ? 'cap' : undefined })
for (let i = 0; i < 2; i++) person('a child', { way: way(Array.from({ length: 10 }, (_, k) => [-112 + Math.cos(k / 5 * Math.PI) * (8 + i), -12 + Math.sin(k / 5 * Math.PI) * (8 + i)] as Point)), from: i * 20, pace: 2.6, stance: 'jog', stops: 2, rest: 3, size: .68, holds: i ? 'icecream' : undefined, hat: i ? undefined : 'cap', says: ['AGAIN! AGAIN!', 'Mum! MUM! It did it on ME!', 'Best day ever!'] })
// School: a game of football
for (let i = 0; i < 5; i++) person(i ? 'a footballer' : 'the referee', { way: way(Array.from({ length: 9 }, (_, k) => [105 + Math.cos(k / 4.5 * Math.PI + i * 1.3) * (9 + i * 2.4), -9.5 + Math.sin(k / 4.5 * Math.PI * (i % 2 ? 1 : -1) + i) * (4 + i)] as Point)), pace: 2.7, stance: 'jog', stops: 3, rest: 1.4, size: .78, coat: i ? i % 2 ? '#d92b1e' : '#2f7fd6' : '#151a2e', legs: '#fdfaf0', skirt: false, says: ['Ref! REF!', 'That’s a foul!', 'Fowl! FOWL!'] })
// The wedding on the promenade. The cake stands between them.
export const CAKE = { x: -72, z: 85.5 }
person('the bride', { x: CAKE.x - 2.2, z: CAKE.z + .1, h: Math.PI / 2, coat: '#fdfaf0', legs: '#fdfaf0', skirt: true, hair: '#a8642c', says: ['Not the DRESS!', 'Fifteen hundred pounds!', 'Something borrowed, something… ew.'] })
person('the groom', { x: CAKE.x + 2.2, z: CAKE.z + .1, h: -Math.PI / 2, coat: '#151a2e', legs: '#151a2e', skirt: false, hat: 'tophat', says: ['It’s good luck! It’s GOOD LUCK!', 'I do… not want that.'] })
person('the vicar', { x: CAKE.x, z: CAKE.z + 1.8, h: 0, coat: '#151a2e', legs: '#151a2e', skirt: true, hat: 'glasses', hair: '#c9c3b2', says: ['Heavens!', 'If anybody objects… oh.', 'Forgive them. I don’t.'] })
for (let i = 0; i < 4; i++) person('a wedding guest', { x: CAKE.x - 4.6 + i * 3, z: CAKE.z - 2.6 - (i % 2) * .8, h: Math.PI, hat: i % 2 ? 'sunhat' : undefined, says: ['I’m only here for the cake.', 'Is this part of it?'] })
// The beach and the pier
const towels = props.filter(p => p.kind === 'towel').slice(0, 5)
for (const p of towels) person('a sunbather', { x: p.x, z: p.z, h: -p.a, stance: 'lie', coat: some(['#d92b1e', '#ffcf21', '#2f7fd6']), legs: '#eab58c', skirt: false, hat: roll() < .5 ? 'sunhat' : 'glasses', says: ['That’s not sun cream.', 'Cloudy with a chance of WHAT?'] })
for (let i = 0; i < 4; i++) person(i ? 'somebody on the pier' : 'the ice cream fan', { way: walk([i % 2 ? -30.1 : -37.9, 96], [i % 2 ? -30.1 : -37.9, 174 + i], [-37.9 + i * 3, 181]), pace: 1.1, stops: 5, rest: 5, holds: i % 2 ? 'chips' : 'icecream', hat: i === 2 ? 'sunhat' : undefined })
for (let i = 0; i < 3; i++) person('somebody by the sea', { way: walk([-140 + i * 6, 81.2 + i * .8], [-20, 81.2 + i * .8], [130 - i * 10, 81.2 + i * .8]), from: i * 170, holds: (['icecream', 'chips', 'phone'] as Kind[])[i], hat: i ? 'sunhat' : undefined })
// The harbour, the building site, the allotments, the hill and the lighthouse
for (const [x, z, h] of [[60, 99.5, Math.PI], [26, 150, Math.PI / 2], [112, 173, Math.PI]] as const) person('a fisher', { x, z, h, y: 0, stance: 'sit', hat: 'cap', holds: 'fish', coat: '#ffcf21', legs: '#2f7550', skirt: false, says: ['That’s the biggest one today. And it’s on me.', 'You’ll scare the fish!'] })
for (const [x, y, z] of [[110, 11.3, 40], [116, 11.3, 47], [100, 0, 58], [98, 0, 34]] as const) person('a builder', { x, y, z, h: roll(0, 6), stance: y ? 'sit' : 'work', hat: 'helmet', coat: '#f0882c', legs: '#35508f', skirt: false, holds: y ? 'sandwich' : undefined, says: ['Tea break!', 'Oi! Hard hat area!', 'That’s not in the plans!'] })
for (let i = 0; i < 2; i++) person('a gardener', { x: 92 + i * 17, z: -70.4, h: roll(0, 6), stance: 'work', hat: 'sunhat', coat: '#4f9a4c', says: ['Well, it’s good for the roses.', 'Get off my seeds!'] })
person('a hiker', { way: walk([-48, -232], [-58, -256], [-62, -274], [-63, -286]), pace: .9, rest: 9, hat: 'cap', holds: 'sandwich', says: ['All this way for THIS?', 'Nature, they said.'] })
person('the lighthouse keeper', { way: way([[164, 279], [176, 279], [177, 291], [163, 291]]), hat: 'cap', coat: '#151a2e', says: ['First visitor in a month. Typical.', 'I just cleaned that!'] })

export interface Where { x: number; y: number; z: number; h: number; stance: Stance; /** Metres walked, for the legs */ step: number; /** How fast it runs right now */ run: number; mind: Mind | ''; /** Seconds since it began */ since: number }
/** Where somebody is at `t`, and what they are doing */
export function whereIs(p: Person, mood: Mood, t: number): Where {
  const mind = feels(mood, t), since = t - mood[1]
  let { x, z, h, stance } = p, step = 0, run = 0
  if (p.way) {
    const { way, pace, stops, rest } = p, leg = way.long / stops, each = leg / pace + rest, c = own(mood, t) + p.from, round = Math.floor(c / each), u = c - round * each, walking = Math.min(u, leg / pace)
    let d = round * leg + walking * pace
    if (u > leg / pace) stance = 'stand'
    else run = pace
    if (mind === 'scare' || mind === 'rob') {
      // Off they go, and back again
      const long = mood[2] - mood[1], k = clamp(since / long), far = (mind === 'scare' ? 7 : 3.5) * mood[4]
      d += Math.sin(Math.PI * k) * far
      run = Math.abs(Math.cos(Math.PI * k) * Math.PI / long * far)
      stance = 'jog'
      const at = along(way, d)
      x = at.x
      z = at.z
      h = at.h + (Math.cos(Math.PI * k) * far < 0 ? Math.PI : 0)
      return { x, y: p.y ?? floorAt(p, x, z), z, h, stance, step: d, run, mind, since }
    }
    const at = along(way, d)
    x = at.x
    z = at.z
    h = at.h
    step = d
    if (mind) stance = 'stand'
  }
  if (mind) run = 0
  return { x, y: p.y ?? floorAt(p, x, z), z, h, stance: stance === 'lie' && mind ? 'sit' : stance, step, run, mind, since }
}
const still = new Map<number, number>()
function floorAt(p: Person, x: number, z: number) {
  if (p.way) return z > 96 && z < 200 && x > -48 && x < -20 ? 0 : ground(x, z)
  let y = still.get(p.id)
  if (y === undefined) still.set(p.id, y = floor(x, z, ground(x, z) + 1.5).y)
  return y
}

// ---------------------------------------------------------------- cars

export interface Car { id: number; /** Cars on the same round wait for each other */ loop: number; from: number; look: 'car' | 'van' | 'bus' | 'icecream' | 'taxi'; tone: string; long: number; tall: number; who: string }
/** Left round a block, close to the kerb, with round corners. So no two rounds ever cross. */
const lane = (c: number, r: number): Way => {
  const off = 1.95, x0 = XS[c]! + off, x1 = XS[c + 1]! - off, z0 = ZS[r]! + off, z1 = ZS[r + 1]! - off, k = 3.4, points: Point[] = []
  for (const [x, z, a] of [[x0, z1, 2], [x1, z1, 1], [x1, z0, 0], [x0, z0, 3]] as const) {
    const cx = x + (x === x0 ? k : -k), cz = z + (z === z0 ? k : -k), from = [0, .5, 1, 1.5][a]! * Math.PI
    for (let i = 0; i <= 4; i++) points.push([cx + Math.cos(from - i / 4 * Math.PI / 2) * k, cz + Math.sin(from - i / 4 * Math.PI / 2) * k])
  }
  return way(points)
}
export const LOOPS = ([[1, 1], [2, 1], [1, 2], [2, 2], [3, 1], [2, 0], [0, 2], [3, 0]] as const).map(([c, r]) => lane(c, r))
const SPEED = [6.4, 7, 6.6, 7.4, 7, 6, 6.2, 7.2]
export const cars: Car[] = []
const car = (loop: number, from: number, look: Car['look'], tone: string, who: string) => void cars.push({ id: cars.length, loop, from: from * LOOPS[loop]!.long, look, tone, who, long: { car: 3.9, van: 4.9, bus: 8.6, icecream: 4.9, taxi: 4.1 }[look], tall: { car: 1.55, van: 2.3, bus: 3.3, icecream: 2.5, taxi: 1.65 }[look] })
car(1, 0, 'bus', '#d92b1e', 'the number 9')
car(1, .55, 'car', '#ffcf21', 'somebody’s new car')
car(0, .1, 'taxi', '#151a2e', 'a taxi')
car(0, .6, 'car', '#3f9a98', 'somebody’s clean car')
car(2, .3, 'icecream', '#fdfaf0', 'the ice cream van')
car(3, 0, 'van', '#35508f', 'the fish van')
car(3, .5, 'car', '#e9785c', 'somebody’s car')
car(4, .2, 'car', '#4f9a4c', 'a learner')
car(5, 0, 'car', '#fdfaf0', 'the wedding car')
car(5, .5, 'van', '#ffcf21', 'the post van')
car(6, .4, 'car', '#6a4a5e', 'somebody’s car')
car(7, .3, 'taxi', '#151a2e', 'a taxi')
export function carAt(c: Car, mood: Mood, t: number): { x: number; z: number; h: number; on: boolean } {
  const loop = LOOPS[c.loop]!, d = own(mood, t) * SPEED[c.loop]! + c.from, front = along(loop, d + c.long * .3), back = along(loop, d - c.long * .3)
  return { x: (front.x + back.x) / 2, z: (front.z + back.z) / 2, h: Math.atan2(front.x - back.x, back.z - front.z), on: !feels(mood, t) }
}

// ---------------------------------------------------------------- cats

export interface Cat { id: number; way: Way; from: number; tone: string; stripe: string; name: string }
export const cats: Cat[] = [
  { id: 0, way: walk([-63, -14], [-61, 2], [-46, 5], [-38, -2], [-46, -8]), from: 0, tone: '#f0882c', stripe: '#c9642a', name: 'Marmalade' },
  { id: 1, way: walk([-118, -24], [-100, -20], [-96, -40], [-84, -46]), from: 30, tone: '#151a2e', stripe: '#fdfaf0', name: 'Reverend Paws' },
  { id: 2, way: walk([14, 84], [40, 86], [60, 96], [90, 98]), from: 60, tone: '#8d8f99', stripe: '#5d6582', name: 'Admiral' },
  { id: 3, way: walk([82, -70], [106, -70], [128, -70]), from: 10, tone: '#fdfaf0', stripe: '#e9785c', name: 'Duchess' }
]
export function catAt(c: Cat, mood: Mood, t: number) {
  const o = own(mood, t) + c.from, round = 19, u = o % round, d = Math.floor(o / round) * 9 + Math.min(u, 9 / .9) * .9, at = along(c.way, d), sits = u > 9 / .9
  return { ...at, y: ground(at.x, at.z), sits, step: d, mind: feels(mood, t), since: t - mood[1] }
}

// ---------------------------------------------------------------- what they say

const LINES: Record<Exclude<Mind, 'stop' | 'pounce' | 'hiss'>, string[]> = {
  hit: ['OI!', 'Seriously?!', 'My good coat!', 'Is that… oh no.', 'I JUST washed this!', 'Lucky, they say. LUCKY!', 'Not again!', 'It’s in my EAR!', 'WHO DID THAT?', 'Every. Single. Day.', 'I’m telling the council!'],
  rob: ['THIEF!', 'That was my lunch!', 'Come back here!', 'Give it BACK!', 'Stop that bird!', 'I hadn’t even paid for that!', 'You’ve got a beak on you!'],
  scare: ['AAAAH!', 'RUN!', 'It’s looking at me!', 'They’re organised!', 'Not the face!', 'I’ve seen this film!'],
  look: ['Is that a pigeon?', 'Ooh, look!', 'Don’t look up.', 'Hm. Birds.', 'It’s following me.'],
  laugh: ['HA!', 'Right on the head!', 'Ha ha ha!', 'Did you SEE that?', 'Oh, that’s good.'],
  smug: ['Ha! Umbrella!', 'Not today, bird.', 'I came prepared.'],
  what: ['…what?', 'It’s raining… this?', 'Is this yours?', 'I’m not even surprised.'],
  wave: ['Hello, birdie!', 'Well, hello.', 'Good morning to you too!']
}
/** The same words on every screen: the moment decides */
export function says(p: Person, [, since, , what]: Mood): string {
  if (!what || what === 'stop' || what === 'pounce' || what === 'hiss') return ''
  const k = Math.abs(Math.sin(since * 91.7 + p.id * 7.3) * 9973) % 1
  return p.says && (what === 'hit' || what === 'rob') && k < .62 ? pick(p.says, k / .62) : pick(LINES[what], (k * 7.13) % 1)
}
/** Which side of their way is away from this place: 1 on, -1 back */
export const away = (p: Person, at: Where, x: number, z: number) => p.way && Math.abs(turn(Math.atan2(at.x - x, z - at.z) - at.h)) > Math.PI / 2 ? -1 : 1
export const shopCount = SHOPS.length
