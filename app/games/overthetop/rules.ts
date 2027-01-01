/** Every cost, strength and date of the war. Times are in ticks, distances in paces. */
export const RATE = 10
/** The front is a row of places where a trench can be, 100 paces apart. The first and the last are the headquarters. How many there are depends on the ground. */
export const GAP = 100
export const spot = (slot: number) => slot * GAP + GAP / 2

/** The war starts in August 1914, and a month takes this long. */
export const MONTH = 110
/** A day and a night, in ticks. They take longer than they should, so there is something to see. */
export const DAY = 480
/** How dark it is, from 0 at noon to 1 at midnight, and whether it gets darker. */
export function dark(tick: number) {
  const t = (tick / DAY + 0.18) % 1
  return { much: t < 0.5 ? 0 : t < 0.64 ? (t - 0.5) / 0.14 : t < 0.88 ? 1 : (1 - t) / 0.12, falls: t >= 0.5 && t < 0.76 }
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const monthName = (month: number) => `${MONTHS[(month + 7) % 12]} ${1914 + Math.floor((month + 7) / 12)}`
/** Winter starts in December. */
export const WINTER = 0, SPRING = 1, SUMMER = 2, AUTUMN = 3
export const seasonOf = (month: number) => Math.floor((month + 8) % 12 / 3)
/** What the weather does to digging, to walking between the lines and to tanks that get stuck. */
export const SEASONS = [
  { name: 'Winter', about: 'The ground is frozen. Digging takes longer, and tanks roll on.', dig: 0.7, walk: 1, stuck: 0.35 },
  { name: 'Spring', about: 'The snow melts, and everything turns to mud.', dig: 1, walk: 0.92, stuck: 1.3 },
  { name: 'Summer', about: 'Dry ground. This is when generals attack.', dig: 1.2, walk: 1.08, stuck: 0.8 },
  { name: 'Autumn', about: 'Rain. Men and tanks sink into the mud.', dig: 1, walk: 0.88, stuck: 1.6 }
]
/** Christmas Eve 1914, and how long nobody shoots. In later years it happens about every other Christmas. */
export const CHRISTMAS = 4 * MONTH + 84, TRUCE = 120, MERRY = 0.55
/** What is in the sacks; both sides get the same. */
export const PARCELS = 0, CAKE = 1, SOCKS = 2, COUSINS = 3
export const PRESENTS = ['150 supplies', 'cake, and everybody is on their feet again', 'warm socks, so everyone takes heart', 'a cousin from home with five friends']

export const RIFLES = 0, GUNNERS = 1, HORSE = 2, SAPPERS = 3, STORM = 4, FIELDGUN = 5, TANK = 6, WHIPPET = 7, LANDSHIP = 8
export interface Kind {
  name: string
  about: string
  cost: number
  /** Ticks in training */
  time: number
  men: number
  /** Paces a second */
  speed: number
  range: number
  /** Men hit in the open every second, per man, or in all for a machine */
  fire: number
  melee: number
  machine?: boolean
  /** Goes along when the whistle blows */
  goes: boolean
  /** How easy it is to hit in the open */
  seen: number
  /** Wire cut in a second, out of 100 */
  cut: number
  /** The invention it takes */
  idea?: number
}

export const WIRE = 0, MACHINE_GUN = 1, MINING = 2, GAS = 3, MASKS = 4, DUGOUTS = 5, HELMETS = 6, HEAVY = 7, TUNNELS = 8, TANKS = 9, CREEPING = 10, STORMING = 11, ANTITANK = 12, PLANES = 13, FAST = 14, LORRIES = 15, KITCHENS = 16, AIRSHIPS = 17, CONCRETE = 18, NIGHTS = 19, BIG_GUN = 20, LANDSHIPS = 21, RADIO = 22, ALL_ARMS = 23
export interface Idea {
  name: string
  about: string
  /** Months into the war before anybody thinks of it */
  from: number
  cost: number
  time: number
  after?: number
}
export const IDEAS: Idea[] = [
  { name: 'Barbed wire', about: 'Put wire in front of a trench. Whoever charges gets stuck in it.', from: 1, cost: 120, time: 90 },
  { name: 'Machine guns', about: 'Train gunners. Two of them stop a whole company.', from: 2, cost: 200, time: 120 },
  { name: 'Sappers', about: 'They cut wire, dig twice as fast and may hear a tunnel. Trenches can creep closer to the enemy.', from: 5, cost: 240, time: 150 },
  { name: 'Poison gas', about: 'It goes where the wind goes. Look at the flag first.', from: 8, cost: 340, time: 150 },
  { name: 'Gas masks', about: 'Gas hardly hurts your men any more.', from: 10, cost: 220, time: 120 },
  { name: 'Deep dugouts', about: 'Dig a trench to its third level, out of reach of most shells.', from: 12, cost: 340, time: 150 },
  { name: 'Steel helmets', about: 'A quarter fewer men lost to shells.', from: 14, cost: 300, time: 120 },
  { name: 'Heavy guns', about: 'Barrages twice as long, with bigger shells.', from: 18, cost: 520, time: 180 },
  { name: 'Tunnels', about: 'Dig a mine under their front trench. It takes a while, then it takes the trench.', from: 21, cost: 450, time: 180, after: MINING },
  { name: 'Tanks', about: 'Slow, often stuck, but rifles do nothing to them and wire does nothing either.', from: 25, cost: 500, time: 150 },
  { name: 'Creeping barrage', about: 'A curtain of shells walks ahead of your men and keeps their heads down.', from: 29, cost: 550, time: 180, after: HEAVY },
  { name: 'Storm troops', about: 'Small groups that run from hole to hole. Hard to hit, deadly in a trench.', from: 32, cost: 600, time: 180 },
  { name: 'Anti-tank guns', about: 'A field gun in the front trench. Knocks out tanks.', from: 31, cost: 450, time: 150 },
  { name: 'Ground attack', about: 'A plane comes over low. Whoever is not in a trench regrets it.', from: 36, cost: 550, time: 180 },
  { name: 'Fast tanks', about: 'Twice as quick and seldom stuck.', from: 42, cost: 650, time: 220, after: TANKS },
  { name: 'Lorries', about: 'New men ride to the front, and a trench you take gets help at once.', from: 48, cost: 600, time: 180 },
  { name: 'Field kitchens', about: 'Warm soup. Your men slowly get their heart back.', from: 7, cost: 280, time: 120 },
  { name: 'Airships', about: 'It floats over the front and drops bombs on a building. Slow, huge and full of gas.', from: 11, cost: 420, time: 160 },
  { name: 'Concrete', about: 'Pour bunkers into a deep trench, and later a whole fortress.', from: 17, cost: 600, time: 210, after: DUGOUTS },
  { name: 'Night shifts', about: 'Factories never sleep. They make half as much again.', from: 22, cost: 700, time: 180 },
  { name: 'Railway gun', about: 'It hits any place on the map, far behind their lines too.', from: 34, cost: 850, time: 220, after: HEAVY },
  { name: 'Land ships', about: 'A tank the size of a house. It crushes whatever it reaches, if it gets there.', from: 58, cost: 1200, time: 270, after: TANKS },
  { name: 'Radio', about: 'The second trench hears the whistle too, so two trenches go at once.', from: 52, cost: 600, time: 140 },
  { name: 'All together', about: 'Tanks, planes, shells and men in one plan. Bunkers no longer help, and whoever is fit storms on to the next trench.', from: 78, cost: 1000, time: 200, after: RADIO }
]

export const KINDS: Kind[] = [
  { name: 'Riflemen', about: 'Six men with rifles. Hold a trench, or go over the top.', cost: 30, time: 30, men: 6, speed: 30, range: 320, fire: 0.05, melee: 0.14, goes: true, seen: 1, cut: 3 },
  { name: 'Machine gun', about: 'Stays in the trench and stops a charge.', cost: 70, time: 50, men: 3, speed: 24, range: 420, fire: 0.31, melee: 0.04, goes: false, seen: 1, cut: 0, idea: MACHINE_GUN },
  { name: 'Cavalry', about: 'Fast, and deadly to men in the open. Useless against a trench.', cost: 70, time: 40, men: 5, speed: 68, range: 40, fire: 0.02, melee: 0.3, goes: true, seen: 1.5, cut: 1 },
  { name: 'Sappers', about: 'Cut wire, dig, and listen for tunnels.', cost: 60, time: 40, men: 5, speed: 30, range: 240, fire: 0.03, melee: 0.13, goes: true, seen: 0.9, cut: 30, idea: MINING },
  { name: 'Storm troops', about: 'Hard to hit, deadly in a trench.', cost: 100, time: 60, men: 6, speed: 38, range: 150, fire: 0.05, melee: 0.26, goes: true, seen: 0.5, cut: 18, idea: STORMING },
  { name: 'Anti-tank gun', about: 'Stays in the trench and knocks out tanks.', cost: 110, time: 60, men: 4, speed: 20, range: 400, fire: 0.05, melee: 0.04, goes: false, seen: 1, cut: 0, idea: ANTITANK },
  { name: 'Tank', about: 'Flattens wire, shrugs off bullets, gets stuck in the mud.', cost: 210, time: 100, men: 46, speed: 18, range: 170, fire: 1.3, melee: 2.8, machine: true, goes: true, seen: 1, cut: 1000, idea: TANKS },
  { name: 'Fast tank', about: 'Lighter, quicker and seldom stuck.', cost: 220, time: 80, men: 31, speed: 34, range: 170, fire: 1.3, melee: 2.4, machine: true, goes: true, seen: 1, cut: 1000, idea: FAST },
  { name: 'Land ship', about: 'Enormous, slow and very hard to stop.', cost: 620, time: 200, men: 150, speed: 12, range: 230, fire: 3.4, melee: 6, machine: true, goes: true, seen: 1, cut: 1000, idea: LANDSHIPS }
]

/** Digging a trench, making it a proper one, making it deep, and pouring bunkers and a fortress. */
export const DIG_COST = [45, 60, 90, 170, 300], DIG_TIME = [70, 90, 130, 190, 260], ROOM = [0, 4, 6, 8, 10, 12], DEEPEST = 5
/** How much of the fire still reaches a man in a trench, for bullets and for shells. */
export const COVER = [1, 0.2, 0.12, 0.08, 0.06, 0.045], BLAST = [1, 0.2, 0.09, 0.045, 0.03, 0.02]
/** Ticks that a shell keeps heads down. */
export const PIN = [20, 45, 30, 15, 9, 6]
export const WIRE_COST = 20

export const BARRAGE = 0, GASSING = 1, MINE = 2, CURTAIN = 3, RAID = 4, SHELLING = 5, BOMBS = 6
export interface Power { name: string; cost: number; wait: number; idea?: number }
export const POWERS: Power[] = [
  { name: 'Barrage', cost: 120, wait: 400 },
  { name: 'Gas', cost: 90, wait: 300, idea: GAS },
  { name: 'Mine', cost: 330, wait: 900, idea: TUNNELS },
  { name: 'Creeping barrage', cost: 180, wait: 350, idea: CREEPING },
  { name: 'Plane', cost: 110, wait: 250, idea: PLANES },
  { name: 'Railway gun', cost: 220, wait: 480, idea: BIG_GUN },
  { name: 'Airship', cost: 130, wait: 480, idea: AIRSHIPS }
]
export const MINE_TIME = 320
/** How many places away field guns still hit; a gun park adds to it. */
export const REACH = 7

/** Behind the front every place has room for one building, and every building goes up in five steps. What a side gets is counted over all its steps together. */
export const FACTORY = 0, STATION = 1, BARRACKS = 2, HOSPITAL = 3, GUN_PARK = 4, WORKS = 5, LABORATORY = 6
export interface Site {
  name: string
  about: string
  cost: number
  idea?: number
}
export const SITES: Site[] = [
  { name: 'Factory', about: 'More supplies every second. Each next one adds less.', cost: 150 },
  { name: 'Station', about: 'New men get off the train here, not at headquarters, and they come sooner.', cost: 150 },
  { name: 'Barracks', about: 'Three more squads for every step, more in training at once, and more volunteers.', cost: 150 },
  { name: 'Hospital', about: 'Squads in a trench slowly get their wounded back.', cost: 150 },
  { name: 'Gun park', about: 'Guns are ready sooner, reach further and fire longer.', cost: 200 },
  { name: 'Tank works', about: 'Tanks get cheaper, tougher, and are mended behind the front.', cost: 230, idea: TANKS },
  { name: 'Laboratory', about: 'Ideas cost less and come sooner.', cost: 150 }
]
/** What every next step costs, times the first, and how long it takes. */
export const STEP_COST = [1, 1.8, 3, 5, 8], STEP_TIME = [120, 170, 220, 280, 350], HIGHEST = 5
/** What a factory makes in a second, by its steps */
export const MAKES = [0, 1.8, 4.2, 7.2, 11, 16]
export const BUNKS = 3
/** There are only so many builders, and so many hands for the factories. Every next building of a kind costs half as much again, and all factories together never make more than this. */
export const CREWS = 2, NEXT_ONE = 0.5, HANDS = 36
/** Nobody at home wants to lose, and friends overseas lend a hand: whoever makes less gets this part of the difference. */
export const LOAN = 0.4
/** The closer to home they are pushed, the harder men fight: so much better with their backs to their own headquarters. Only an attack with everything at once breaks that. */
export const GRIT = 2
/** But once the front breaks, it runs. With everything in one plan an attack is this much stronger, and again so much every month after month `SINCE`: */
export const DRIVE = 2, DRIVE_MONTH = 0.15, SINCE = 80
/** And it runs towards whoever is losing: with everything in one plan, every place past the middle makes the next attack this much stronger, and theirs weaker. */
export const RUN = 1

/** Squads on one side at most: without barracks, and with all the barracks in the world */
export const MOST = 26, CROWD = 70
/** In training at the same time, per player */
export const QUEUE = 4
export const PURSE = 200
/** What a side earns in a second: to start with, more every month, and for every place it holds. */
export const PAY = 8.5, PAY_MONTH = 0.3, PAY_PLACE = 0.25

/** A side with fewer squads than this gets a squad from home, this many ticks apart. It costs half as much again as riflemen do, or whatever is left when there is less than that, so nobody saves money by not training. In the last years it takes longer as the army loses heart. */
export const THIN = 9, CALL_UP = 45, CALL_COST = 45
/** Until the last years nobody is left with less than this part of what they face: at home they send whoever can hold a rifle. */
export const EVEN = 0.6

/** Heart: only men and trenches lost take it away, and trenches left without a fight most of all, never time. An army without it fights badly, but it fights on. Against everything in one plan every loss weighs this many times more, and soup no longer helps. */
export const WILL = 100, WILL_MAN = 0.045, WILL_LOST = 4, WILL_LEFT = 8, WILL_TOOK = 3, WILL_TRUCE = 5, WEARY = 2

export const FIELD = 0, MUD = 1, WOOD = 2, VILLAGE = 3, WATER = 4
export interface Ground {
  id: string
  name: string
  about: string
  /** For every place on one half, from a headquarters to the middle. The other half is its mirror image. */
  high: number[]
  kind: number[]
}
export const places = ({ high }: Ground) => high.length * 2 - 1
export const GROUNDS: Ground[] = [
  { id: 'meadow', name: 'Quiet Meadow', about: 'flat, with a village on both sides',
    high: [1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0], kind: [3, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0] },
  { id: 'ridge', name: 'Sausage Ridge', about: 'whoever holds the top shoots down',
    high: [1, 1, 0, 0, 0, 0, 0, 1, 2, 3, 3], kind: [3, 0, 0, 2, 0, 0, 0, 0, 0, 2, 0] },
  { id: 'river', name: 'Little River', about: 'a wet ditch in the middle and a wood to hide in',
    high: [2, 2, 2, 1, 1, 1, 1, 0, 0, 0, 0], kind: [3, 0, 0, 0, 2, 0, 3, 0, 0, 1, 4] },
  { id: 'bog', name: 'The Bog', about: 'mud to your knees, and tanks hate it',
    high: [1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 1], kind: [3, 0, 0, 0, 0, 0, 0, 1, 1, 1, 3] },
  { id: 'long', name: 'The Long Front', about: 'twice as wide, with room for a whole city behind the lines',
    high: [1, 1, 1, 1, 2, 2, 1, 1, 0, 0, 1, 1, 0, 0, 0, 1, 2, 1, 0, 0, 0],
    kind: [3, 0, 0, 0, 0, 2, 0, 0, 0, 3, 0, 0, 0, 1, 0, 0, 2, 0, 0, 0, 3] }
]
/** The most places on any ground */
export const WIDEST = Math.max(...GROUNDS.map(places))
