/** Prompt Wars: every cost, strength and distance. Distances are metres, times are seconds of the war. */

/** Ticks per second */
export const RATE = 5
/** The map is a grid of lettered squares, A1 in the north-west. */
export const SQUARE = 250

/**
 * How big a war is. What makes one long is less the walking than the towns: each one sends more men and has to be taken. So
 * a smaller map also has fewer of them, and smaller armies. The width is a multiple of 750 m, so the map is three by two and
 * ends with a whole square.
 */
export type Size = 'small' | 'medium' | 'large'
type Between = [low: number, high: number]
export interface Extent {
  name: string
  about: string
  w: number
  h: number
  /** Where the towns of the western side are, the capital first; the eastern side has the same, turned half a circle */
  towns: [x: number | Between, y: Between, trade: Trade][]
  /** Pairs of towns along the river that nobody owns */
  open: number
  hills: number
  woods: number
  /** Towns this close get a road */
  reach: number
  fords: number[]
  /** Units a side may have without towns, the most it can ever have, and how many live off the land: alone, and with two on a side */
  room: number
  most: [number, number]
  free: [number, number]
  /** Men a town can send for each level, and how many more come of age every minute. This ends wars, so it decides how long they are. */
  people: number
  births: number
  /** The highest level of a town, and of its walls. Behind walls a handful of men can hold out for an hour. */
  top: number
  walls: number
}
export const SIZES: Record<Size, Extent> = {
  small: {
    name: 'Valley', about: 'Three towns each, two free, no walls. About half an hour', w: 3000, h: 2000, towns: [[600, [850, 1150], 'market'], [[900, 1050], [330, 480], 'recruits'], [[900, 1050], [1520, 1670], 'horses']], open: 1,
    hills: 4, woods: 6, reach: 1100, fords: [250, 1000, 1750], room: 20, most: [54, 32], free: [26, 14], people: 150, births: 4, top: 3, walls: 0
  },
  medium: {
    name: 'Province', about: 'Four towns each, two free, bigger armies. About an hour', w: 4500, h: 3000, towns: [[500, [1250, 1750], 'market'], [900, [450, 700], 'recruits'], [1000, [2300, 2550], 'horses'], [1450, [1300, 1700], 'powder']], open: 1,
    hills: 7, woods: 8, reach: 1300, fords: [320, 920, 1500, 2080, 2680], room: 31, most: [80, 46], free: [34, 19], people: 600, births: 7, top: 4, walls: 1
  },
  large: {
    name: 'Whole country', about: 'The grand war: the biggest armies and real sieges. An evening', w: 6000, h: 4000, towns: [[480, [1650, 2350], 'market'], [1050, [560, 900], 'recruits'], [1150, [3050, 3400], 'horses'], [1850, [1350, 1750], 'powder'], [1950, [2400, 2750], 'recruits']], open: 2,
    hills: 9, woods: 11, reach: 1500, fords: [420, 1230, 2000, 2770, 3580], room: 42, most: [110, 62], free: [44, 24], people: 2200, births: 16, top: 5, walls: 3
  }
}

export type Arm = 'foot' | 'horse' | 'guns' | 'work'
export interface Cost { gold: number; men: number; horses: number; powder: number }
export interface Kind {
  key: string
  name: string
  arm: Arm
  men: number
  nerve: number
  /** Walking in line; a column goes faster */
  speed: number
  charge: number
  range: number
  /** Seconds between volleys */
  load: number
  /** Share of the muskets that hits at half range, or men hit by each gun */
  aim: number
  blade: number
  sight: number
  cost: Cost
  time: number
  /** The building it is trained in, and its level */
  from: [BuildingKey, number]
  tech?: TechKey
  about: string
}
export type BuildingKey = 'barracks' | 'stables' | 'arsenal' | 'academy' | 'hospital' | 'walls'
export type TechKey = 'drill' | 'bayonet' | 'steady' | 'staff' | 'logistics' | 'shells' | 'semaphore' | 'rockets' | 'balloons' | 'siegecraft'

const cost = (gold: number, men: number, horses = 0, powder = 0): Cost => ({ gold, men, horses, powder })
export const KINDS = [
  { key: 'line', name: 'Line infantry', arm: 'foot', men: 560, nerve: 100, speed: 6, charge: 11, range: 125, load: 10, aim: 0.05, blade: 1, sight: 520, cost: cost(110, 560, 0, 20), time: 45, from: ['barracks', 1], about: 'The army. Three ranks shoot, squares stop horse.' },
  { key: 'light', name: 'Light infantry', arm: 'foot', men: 420, nerve: 105, speed: 7.5, charge: 12, range: 185, load: 11, aim: 0.055, blade: 0.85, sight: 700, cost: cost(140, 420, 0, 20), time: 45, from: ['barracks', 1], about: 'Shoots further, fights loose, good in woods and towns.' },
  { key: 'guard', name: 'Guard', arm: 'foot', men: 600, nerve: 165, speed: 6.2, charge: 12, range: 125, load: 8.5, aim: 0.06, blade: 1.6, sight: 520, cost: cost(280, 600, 0, 30), time: 90, from: ['barracks', 3], about: 'Few and very steady. When they run, everybody near them wavers.' },
  { key: 'hussars', name: 'Hussars', arm: 'horse', men: 260, nerve: 95, speed: 17, charge: 27, range: 0, load: 0, aim: 0, blade: 2.5, sight: 1150, cost: cost(130, 260, 260), time: 45, from: ['stables', 1], about: 'Fast eyes. Catches riders, guns and men who run.' },
  { key: 'lancers', name: 'Lancers', arm: 'horse', men: 280, nerve: 105, speed: 15.5, charge: 26, range: 0, load: 0, aim: 0, blade: 3.1, sight: 850, cost: cost(190, 280, 280), time: 60, from: ['stables', 2], about: 'The only horse that hurts a shaken square.' },
  { key: 'cuirassiers', name: 'Cuirassiers', arm: 'horse', men: 300, nerve: 135, speed: 13.5, charge: 24, range: 0, load: 0, aim: 0, blade: 4, sight: 700, cost: cost(280, 300, 320), time: 75, from: ['stables', 2], about: 'The hammer. Breaks lines, breaks itself on squares.' },
  { key: 'foot battery', name: 'Foot battery', arm: 'guns', men: 130, nerve: 90, speed: 6, charge: 6, range: 850, load: 9, aim: 0.9, blade: 0.5, sight: 700, cost: cost(200, 130, 90, 50), time: 60, from: ['arsenal', 1], about: 'Eight guns. Ball far away, canister close by.' },
  { key: 'heavy battery', name: 'Heavy battery', arm: 'guns', men: 170, nerve: 95, speed: 4.2, charge: 4.2, range: 1150, load: 11, aim: 1.5, blade: 0.5, sight: 800, cost: cost(340, 170, 140, 80), time: 80, from: ['arsenal', 2], about: 'Ten twelve-pounders. Slow, and everybody notices.' },
  { key: 'howitzers', name: 'Howitzers', arm: 'guns', men: 130, nerve: 90, speed: 5.4, charge: 5.4, range: 1000, load: 12, aim: 1.25, blade: 0.5, sight: 700, cost: cost(320, 130, 100, 90), time: 75, from: ['arsenal', 2], tech: 'shells', about: 'Shells go over hills, and cover helps little.' },
  { key: 'rockets', name: 'Rocket troop', arm: 'guns', men: 120, nerve: 85, speed: 11, charge: 11, range: 900, load: 14, aim: 0.8, blade: 0.5, sight: 700, cost: cost(260, 120, 140, 70), time: 60, from: ['arsenal', 2], tech: 'rockets', about: 'Hits few, frightens many. Travels like horse.' },
  { key: 'siege train', name: 'Siege train', arm: 'guns', men: 200, nerve: 85, speed: 2.8, charge: 2.8, range: 1000, load: 15, aim: 1.1, blade: 0.4, sight: 600, cost: cost(480, 200, 200, 140), time: 110, from: ['arsenal', 3], tech: 'siegecraft', about: 'Knocks walls down six times as fast.' },
  { key: 'engineers', name: 'Engineers', arm: 'work', men: 180, nerve: 90, speed: 7, charge: 9, range: 90, load: 12, aim: 0.03, blade: 0.8, sight: 500, cost: cost(150, 180, 30, 10), time: 45, from: ['arsenal', 1], about: 'Build redoubts, bridges, depots and balloons, and breach walls.' }
] as const satisfies readonly Kind[] as readonly Kind[]
export const LINE = 0, LIGHT = 1, GUARD = 2, HUSSARS = 3, LANCERS = 4, CUIRASSIERS = 5, FOOT_GUNS = 6, HEAVY_GUNS = 7, HOWITZERS = 8, ROCKETS = 9, SIEGE = 10, ENGINEERS = 11

export const BUILDINGS: Record<BuildingKey, { name: string; most: number; gold: number; time: number; about: string }> = {
  barracks: { name: 'Barracks', most: 3, gold: 150, time: 40, about: '1 line and light infantry, 3 Guard. Each level trains faster.' },
  stables: { name: 'Stables', most: 2, gold: 180, time: 45, about: '1 hussars, 2 lancers and cuirassiers.' },
  arsenal: { name: 'Arsenal', most: 3, gold: 200, time: 50, about: '1 foot batteries and engineers, 2 heavy guns, 3 siege train.' },
  academy: { name: 'Academy', most: 3, gold: 260, time: 60, about: 'Research, up to its own level.' },
  hospital: { name: 'Hospital', most: 2, gold: 160, time: 45, about: 'Units near the town that rest or have no orders get men back, out of the same store that trains new ones.' },
  walls: { name: 'Walls', most: 3, gold: 240, time: 70, about: 'Nobody gets in until the walls are breached.' }
}
/** The highest level of a building, on a map of this size */
/** From how far guns break walls, as a part of their range */
export const BREACH = 0.76
export const tallest = (building: BuildingKey, size: Size) => building === 'walls' ? SIZES[size].walls : BUILDINGS[building].most
export const TECHS: Record<TechKey, { name: string; level: number; gold: number; time: number; about: string }> = {
  drill: { name: 'Musket drill', level: 1, gold: 250, time: 70, about: 'Everybody loads 15% faster.' },
  bayonet: { name: 'Bayonet drill', level: 1, gold: 220, time: 60, about: 'Infantry fights 25% better hand to hand.' },
  logistics: { name: 'Supply trains', level: 1, gold: 260, time: 70, about: 'March 15% faster, and powder lasts longer.' },
  staff: { name: 'General staff', level: 1, gold: 240, time: 60, about: 'Four more riders.' },
  steady: { name: 'Veterans', level: 2, gold: 400, time: 100, about: '15% more resolve.' },
  shells: { name: 'Shells', level: 2, gold: 350, time: 90, about: 'Arsenals can make howitzers.' },
  semaphore: { name: 'Semaphore', level: 2, gold: 420, time: 90, about: 'Orders arrive twice as fast.' },
  rockets: { name: 'Rockets', level: 2, gold: 380, time: 90, about: 'Arsenals can make rocket troops.' },
  balloons: { name: 'Balloons', level: 3, gold: 520, time: 110, about: 'Engineers can send up a balloon that sees over every hill.' },
  siegecraft: { name: 'Siegecraft', level: 3, gold: 600, time: 130, about: 'Arsenals can make siege trains.' }
}
export type WorkKey = 'redoubt' | 'bridge' | 'depot' | 'abatis' | 'balloon'
export const WORKS: Record<WorkKey, { name: string; gold: number; time: number; hp: number; about: string }> = {
  redoubt: { name: 'Redoubt', gold: 120, time: 40, hp: 400, about: 'Earth walls: whoever stands within 55 m, friend or foe, takes a third of the hits, and horse can’t charge in.' },
  bridge: { name: 'Bridge', gold: 160, time: 45, hp: 300, about: 'A new way over the river.' },
  depot: { name: 'Depot', gold: 140, time: 35, hp: 200, about: 'Powder and rest for everybody within 600 m.' },
  abatis: { name: 'Abatis', gold: 60, time: 20, hp: 150, about: 'Felled trees, 120 m wide. Horse can’t cross, others slow down, yours too.' },
  balloon: { name: 'Balloon', gold: 200, time: 40, hp: 60, about: 'Sees 2,500 m in every direction, over hills and woods.' }
}

export type Trade = 'recruits' | 'horses' | 'powder' | 'market'
/** What a town gives every minute for each level */
export const INCOME: Record<Trade, Cost> = {
  recruits: cost(40, 420, 15, 12), horses: cost(40, 130, 110, 12), powder: cost(40, 130, 15, 60), market: cost(120, 130, 15, 12)
}
export const LEVELS = ['', 'village', 'town', 'large town', 'city', 'fortress city']
export const growth = (level: number) => ({ gold: 100 * level * (level + 1), time: 45 * level })
/** Everybody within this distance belongs to the town's fight. */
export const TOWN = 240
export const DEPOT = 600
export const RIDERS = 10, RIDE = 42, VOICE = 260
export const CANISTER = 260
/** How many units one team may have, by its towns and by the number of teams */
export const limit = (levels: number, teams: number, size: Size) => Math.min(mostOf(teams, size), SIZES[size].room + Math.floor(levels * 2.5))
export const mostOf = (teams: number, size: Size) => SIZES[size].most[teams > 2 ? 1 : 0]
/** So many units live off the land. Every one above it has to be paid each minute, so a big army needs many towns. */
export const FREE = (teams: number, size: Size) => SIZES[size].free[teams > 2 ? 1 : 0]
export const WAGE = 11
/** Gold for a horse or a barrel of powder in a market, and what one costs there */
export const SELL = 0.3, BUY = 1.2

export const TEAMS = [
  { name: 'France', coat: '#2f57d6' },
  { name: 'Britain', coat: '#d92b1e' },
  { name: 'Bavaria', coat: '#4fa3d8' },
  { name: 'Netherlands', coat: '#e8772e' }
] as const
export const SIDES = ['France', 'Coalition'] as const
