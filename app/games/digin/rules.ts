/** Every cost, strength and sentence of Dig In. Times are in ticks, distances in cells, speeds in cells a second. */
export const RATE = 15
export const W = 96, H = 96, N = W * H
export const SEATS = 4
/** The state from `save()` belongs to this version of the rules. Raise it when an old one would no longer fit. */
export const VERSION = 1

export const EARTH = 0, WOOD = 1, SCRAP = 2, FUEL = 3
export const STUFF = ['earth', 'wood', 'scrap', 'fuel'] as const
export type Cost = readonly [earth: number, wood: number, scrap: number, fuel: number]
/** What you start with, and what the cart leaves at your lamp every dawn, however the night went. */
export const PURSE: Cost = [8, 18, 12, 4], DAWN: Cost = [0, 8, 6, 3]

// ---- The dead

/** How they find their way */
export const WALK = 0, EAT = 1, BIG = 2, CLIMB = 3, OPEN = 4, YARD = 5, LAMPS = 6, FIELDS = 7
export interface Kind {
  id: string; name: string; what: string; answer: string
  /** They come from this night on, and count for so many points. */
  from: number; points: number
  hp: number; speed: number; bite: number
  /** Damage to what you built, a tick */
  chew: number
  way: number; teeth?: number
  /** Heavy: harder to push, and wire tears */
  heavy?: boolean
}
const z = (id: string, name: string, from: number, points: number, hp: number, speed: number, bite: number, chew: number, way: number, what: string, answer: string, more: Partial<Kind> = {}): Kind => ({ id, name, from, points, hp, speed, bite, chew, way, what, answer, ...more })
export const DEAD: readonly Kind[] = [
  z('villager', 'Villager', 1, 1, 21, 1.35, 7, 1, WALK, 'Walks straight at you, falls into ditches and fills them with bodies.', 'Any gun. By day, clear the ditch.'),
  z('paperboy', 'Paperboy', 2, 1, 16, 3.3, 5, 0.5, WALK, 'Runs ahead of the rest, to whoever is outside.', 'Wire, mud, or the spade.'),
  z('butcher', 'Butcher', 4, 4, 130, 1.05, 16, 2, WALK, 'Bullets from the front do a third.', 'Get behind him, or use fire.', { heavy: true }),
  z('brewer', 'Brewer', 5, 3, 55, 1.15, 8, 1, WALK, 'Bursts where he dies: a hole in your wall, a crater in the field.', 'Shoot him far out, among his friends.'),
  z('mason', 'Mason', 6, 4, 100, 1.15, 8, 5, EAT, 'Ignores people and eats walls five times as fast.', 'Earth banks. There is nothing in them to eat.', { heavy: true }),
  z('postman', 'Postman', 7, 2, 40, 1.7, 7, 1, OPEN, 'Always finds the way that is open, and the rest follow.', 'Leave one way open, and make it the worst.'),
  z('gravedigger', 'Gravedigger', 8, 4, 65, 1.5, 11, 1, WALK, 'Goes under walls and ditches, and comes up in your yard.', 'A brick floor, and a listening post to hear him.'),
  z('milkman', 'Milkman', 9, 3, 40, 1.2, 5, 1, WALK, 'Throws sour milk over walls at anyone who stands still.', 'A trench or a roof. Or keep moving.'),
  z('sweep', 'Chimney sweep', 10, 3, 34, 1.9, 8, 1, CLIMB, 'Climbs any wall.', 'Wire on top, oil in front.'),
  z('huntsman', 'Huntsman', 11, 4, 75, 1.25, 9, 1, WALK, 'Five dogs, which jump ditches one wide and low bags.', 'Make the ditch two wide.'),
  z('lamplighter', 'Lamplighter', 12, 3, 45, 1.8, 6, 2, LAMPS, 'Puts out your lamps, one by one.', 'More than one lamp, and a flare.'),
  z('pigeons', 'Pigeon man', 12, 4, 50, 1.1, 6, 1, WALK, 'His birds fly over everything and peck whoever aims.', 'A net, a shotgun, or bees.'),
  z('carpenter', 'Carpenter', 13, 4, 60, 1.35, 7, 1, WALK, 'Lays planks over your ditch.', 'Shoot him first, or burn the bridge.'),
  z('nurse', 'Nurse', 14, 5, 55, 1.15, 6, 1, WALK, 'Gets the bodies around her back on their feet.', 'Burn or bury them. No bodies, no work.'),
  z('bride', 'Bride', 15, 5, 65, 1.2, 12, 1, WALK, 'Screams, and everyone who hears it runs.', 'One good shot before she is close.'),
  z('librarian', 'Librarian', 16, 4, 60, 1.7, 15, 1, OPEN, 'Makes no sound, and cannot be seen in the dark.', 'Lamps, and cans on a string.'),
  z('taxman', 'Taxman', 17, 5, 95, 1.6, 6, 2, YARD, 'Ignores you, empties your store and walks off with it.', 'Get him on his way back. He pays double.'),
  z('fisherman', 'Fisherman', 18, 5, 90, 1.2, 9, 1, WALK, 'Walks through a moat and hooks people off the wall.', 'Current in the water.'),
  z('electrician', 'Electrician', 19, 5, 80, 1.3, 9, 1, WALK, 'Drinks power: turrets near him stop.', 'Guns in your hands, and the crank gun.'),
  z('undertaker', 'Undertaker', 20, 15, 300, 0.8, 14, 2, BIG, 'Behind his coffin to your gate, with six of them inside.', 'Break it open far away.', { heavy: true, teeth: 5 }),
  z('scarecrow', 'Scarecrow', 21, 6, 90, 1.4, 12, 1, WALK, 'Bullets go through the straw. By day it just stands there.', 'Fire, or something sharp. And look around by day.'),
  z('pair', 'Three-legged pair', 22, 6, 110, 1.6, 12, 1.5, WALK, 'Get up again, unless the second hit follows within three seconds.', 'Keep shooting when they fall, or use one explosion.'),
  z('conductor', 'Bandmaster', 24, 7, 110, 1.1, 8, 1, WALK, 'Nothing slows down those around him: no mud, cold or shock.', 'Pull him out with the harpoon.'),
  z('friend', 'Old friend', 99, 0, 190, 2, 12, 2, WALK, 'Whoever you left lying out there, with one of their own guns.', 'Bring everybody home. Beat it to get the gun back.', { teeth: 6 }),
  // These only come with somebody else.
  z('dog', 'Dog', 99, 0, 12, 3.6, 4, 0.5, CLIMB, 'Comes with the Huntsman.', 'Two cells of ditch.'),
  z('bird', 'Pigeon', 99, 0, 5, 3.4, 2, 0, CLIMB, 'Comes with the Pigeon man.', 'A net.'),
  // Every fifth night one of these leads the rest.
  z('ploughman', 'The Ploughman', 99, 0, 900, 1.5, 22, 30, BIG, 'Ploughs in a straight line through banks, wire and ditches, and leaves a furrow.', 'Make him turn where you want a ditch.', { heavy: true, teeth: 12 }),
  z('organist', 'The Organist', 99, 0, 700, 1, 12, 2, WALK, 'Sits out of range. While he plays, the dead get up. When the others are gone, he comes to you.', 'A rifle reaches him. Or hold on until he comes.', { heavy: true, teeth: 12 }),
  z('roller', 'The Steamroller', 99, 0, 1400, 0.9, 30, 40, BIG, 'Flattens everything that stands up.', 'Mud, or a ditch three wide. Then mines.', { heavy: true, teeth: 12 }),
  z('mole', 'Old Mole', 99, 0, 800, 1.2, 20, 4, WALK, 'Digs out the ground under your base until it sinks.', 'Hear him, and blow him up when he surfaces.', { heavy: true, teeth: 12 }),
  z('flock', 'The Flock', 99, 0, 650, 2, 3, 0, CLIMB, 'A cloud of crows. Walls mean nothing to it, and it keeps you away from your teeth.', 'Nets, shotguns and a searchlight.', { heavy: true, teeth: 12 }),
  z('mayor', 'The Mayor', 99, 0, 800, 1, 14, 2, WALK, 'His speeches drive them wild, and he always brings another butcher.', 'Get to him first. When he falls, they stand around, lost.', { heavy: true, teeth: 12 }),
  z('wheel', 'The Big Wheel', 99, 0, 1300, 1.7, 26, 30, BIG, 'Rolls right through, and drops a passenger at every turn.', 'Harpoon the axle, or dig where it will fall.', { heavy: true, teeth: 12 }),
  z('landlord', 'The Landlord', 99, 0, 2500, 1.1, 30, 12, BIG, 'Wakes when the last grave is closed. All ground is his: his hands come out of every hole you ever dug.', 'Decide which holes to fill, and which to trap.', { heavy: true, teeth: 30 })
]
/**
 * What they leave behind for you, next to teeth: of everything they carry, how much is earth, wood, scrap and fuel. Whoever leads them
 * carries exactly so many. Who isn't here has nothing.
 */
export const LEAVES: Readonly<Record<string, Cost>> = {
  villager: [0, 0.6, 0.3, 0.1], paperboy: [0, 0.3, 0.7, 0], butcher: [0, 0, 1, 0], brewer: [0, 0.2, 0, 0.8], mason: [0.8, 0, 0.2, 0], postman: [0, 0.3, 0.7, 0], gravedigger: [0.4, 0.4, 0.2, 0], milkman: [0, 0, 1, 0],
  sweep: [0, 1, 0, 0], huntsman: [0, 0.3, 0.7, 0], lamplighter: [0, 0, 0.2, 0.8], pigeons: [0, 1, 0, 0], carpenter: [0, 1, 0, 0], nurse: [0, 0, 0.3, 0.7], bride: [0, 0, 1, 0], librarian: [0, 1, 0, 0], taxman: [0, 0, 1, 0],
  fisherman: [0, 0.7, 0.3, 0], electrician: [0, 0, 0.8, 0.2], undertaker: [0, 1, 0, 0], scarecrow: [0, 1, 0, 0], pair: [0, 1, 0, 0], conductor: [0, 0, 1, 0],
  ploughman: [0, 4, 16, 0], organist: [0, 14, 8, 0], roller: [0, 0, 16, 6], mole: [12, 0, 12, 0], flock: [0, 12, 6, 2], mayor: [0, 4, 16, 2], wheel: [0, 4, 18, 2], landlord: [0, 20, 20, 10]
}
const named = <T extends { id: string }>(list: readonly T[]) => Object.fromEntries(list.map((one, i) => [one.id, i])) as Record<string, number>
/** The place of each in DEAD */
export const Z = named(DEAD)
export const BOSSES = ['ploughman', 'organist', 'roller', 'mole', 'flock', 'mayor', 'wheel'] as const
export const isBoss = (k: number) => k >= Z.ploughman!
export const flies = (k: number) => k === Z.bird || k === Z.flock

// ---- The nights

/** How many points of dead come: a few in the first night, and always a bit more than last time. */
export const points = (night: number, people: number, hard: number) => Math.round((14 + 12 * (night - 1) + 2.5 * (night - 1) * (night - 1)) * (1 + 0.7 * (people - 1)) * [0.7, 1, 1.3][hard]!)
/** What all of tonight's dead carry together. The harder night brings more of them, not more of this. */
export const purse = (night: number, people: number) => Math.min(60, 22 + 2 * (night - 1)) * (1 + 0.35 * (people - 1))
/** They also get a little tougher every night, and when a grave closes the others push harder. */
export const tough = (night: number, closed: number, heads: number, hard: number) => (1 + 0.08 * (heads - 1) + 0.09 * (heads - 1) * (heads - 1))
  * (1 + 0.06 * (night - 1) + 0.011 * (night - 1) * (night - 1)) * (1 + 0.1 * closed) * [0.72, 1, 1.12][hard]!
/** How hard they bite and how fast they walk, as the nights go by */
export const fierce = (night: number) => 1 + 0.03 * night
export const brisk = (night: number) => Math.min(1.4, 1 + 0.02 * (night - 1))
/** What one of the computer's people counts for, when the night decides how many to send */
export const HAND = 0.8
/** More than this never walk around at once; the rest waits below. */
export const MOST = 300
/** Seconds over which a night's dead come up */
export const spread = (night: number) => Math.min(95, 34 + night * 4)
export const BOSS_EVERY = 5, CARDS_FROM = 6
/** Teeth for the next card, for one person */
export const need = (level: number, people: number) => Math.round((5 + level * 3.5 + level * level * 0.06) * (1 + 0.7 * (people - 1)))

export interface Card { id: string; name: string; what: string; gain: string }
export const CARDS: readonly Card[] = [
  { id: 'moon', name: 'Full moon', what: 'You see everything. They walk a quarter faster.', gain: 'Three teeth for every two' },
  { id: 'dark', name: 'New moon', what: 'Only lamps give light.', gain: 'A crate at dawn' },
  { id: 'rain', name: 'Rain', what: 'Everyone is wet, and fire goes out.', gain: 'Ditches fill with water' },
  { id: 'frost', name: 'Frost', what: 'Water freezes: they walk over your moat. Digging takes twice as long.', gain: 'Hard hits break them, no bodies' },
  { id: 'wind', name: 'Wind', what: 'Your guns reach a little less far.', gain: 'Wood blows in' },
  { id: 'fog', name: 'Fog', what: 'Nobody sees farther than six cells.', gain: 'They don’t either' },
  { id: 'market', name: 'Market night', what: 'Half as many, and not one villager.', gain: 'A card for everybody' },
  { id: 'double', name: 'Double shift', what: 'Two nights, no day in between.', gain: 'A second crate and a boss gift' },
  { id: 'quiet', name: 'Quiet please', what: 'Whoever hears a shot starts to run.', gain: 'The spade gives two teeth' },
  { id: 'gold', name: 'Gold teeth', what: 'Crows take the teeth that fall in the dark.', gain: 'All teeth count double' }
]
export const C = named(CARDS)

// ---- Guns

export const BULLET = 1, BLADE = 2, HEAT = 3, SHOCK = 4, BANG = 5, COLD = 6, STING = 7
export interface Gun {
  id: string; name: string; what: string
  /** The choice at rank three */
  sides: readonly [string, string]
  /** What it becomes at rank five, with a boss gift and this building in your light */
  built: string; gold: string; does: string
  harm: number; every: number; reach: number
  /** Shots before it wants the store. 0: never runs out. */
  ammo: number
  /** Makes no noise */
  quiet?: boolean
}
const g = (id: string, name: string, harm: number, every: number, reach: number, ammo: number, what: string, sides: readonly [string, string], built: string, gold: string, does: string, quiet?: boolean): Gun => ({ id, name, harm, every, reach, ammo, what, sides, built, gold, does, quiet })
export const GUNS: readonly Gun[] = [
  g('handgun', 'Handgun', 9, 7, 7.5, 0, 'Never runs out, and still works when you are down.', ['Covers your back', 'Every sixth shot knocks down'], 'bell', 'Last Word', 'Once a night, just before you go down, it empties itself into everyone around you.'),
  g('spade', 'Spade', 15, 12, 1.7, 0, 'Digs, hits and buries, without noise.', ['Swings all the way round', 'Hits that also dig'], 'kiln', 'Six Feet', 'Whoever it fells is buried on the spot. No body, and one more tooth.', true),
  g('shotgun', 'Shotgun', 7, 20, 5, 26, 'Throws them back, into ditch or fire.', ['Longer', 'Wider'], 'sawmill', 'Door Knocker', 'Whoever flies back takes the whole row along.'),
  g('rifle', 'Hunting rifle', 26, 23, 13, 24, 'Goes through a whole row, harder with each one.', ['Through your own walls', 'Nearly twice as quick'], 'tower', 'Long Goodbye', 'The bullet turns round at the end and comes back.'),
  g('tommy', 'Tommy gun', 5, 2, 8, 150, 'Holds up a crowd, and eats ammo.', ['Faster the longer it fires', 'Short bursts that stagger'], 'store', 'The Typewriter', 'A belt to the store: endless, as long as you stay close.'),
  g('crossbow', 'Crossbow', 30, 20, 11, 22, 'Nobody hears it, and it goes through two.', ['Bolts on a rope, which hold them', 'Bolts that burn'], 'ear', 'Clothesline', 'A line between every two bolts: it trips them and carries current.', true),
  g('flare', 'Flare pistol', 4, 75, 12, 10, 'Lights them up. What is lit is hit harder by everybody.', ['Hangs in the air', 'Sets things on fire'], 'lamp', 'Sunday Morning', 'Under this flare they think it is day, and stand still.'),
  g('burner', 'Weed burner', 3, 2, 3.6, 130, 'Burns zombies, bodies and oil.', ['Farther', 'Wider'], 'still', 'Slow Roast', 'The fire stays on them, and walks on to the next.'),
  g('hose', 'Fire hose', 0.5, 2, 6.5, 170, 'Hardly hurts. Pushes, wets, puts out and fills ditches.', ['A hard jet', 'Rain all around'], 'pump', 'High Tide', 'A wave that carries everything out of a ditch, bodies too.', true),
  g('spark', 'Spark gun', 15, 16, 7, 30, 'Jumps from one wet zombie to the next.', ['Three more jumps', 'A longer shock'], 'power', 'Bad Wiring', 'Everyone it kills charges the nearest turret.'),
  g('thumper', 'Thumper', 34, 34, 9, 14, 'Grenades, for where they stand together.', ['Bounces', 'Sticks to one'], 'mortar', 'Landscaper', 'Its craters become a ditch where you aim.'),
  g('harpoon', 'Harpoon', 22, 36, 9, 16, 'Pulls one out of the crowd, through whatever lies between.', ['Two hooks', 'A longer rope'], 'crank', 'Fishing Trip', 'Pulls a whole string of them through your ditch.', true),
  g('nails', 'Nail gun', 7, 4, 7, 90, 'Mends your walls near whoever it hits.', ['Mends more', 'Nails down feet'], 'bench', 'Barn Raiser', 'Puts up a fence where you shoot.'),
  g('elephant', 'Elephant gun', 170, 70, 12, 8, 'One shot. Stops a boss in its tracks, and throws you back.', ['Loads faster', 'Kicks harder'], 'catapult', 'Excuse Me', 'Nobody dares to step into the lane it shot, for a while.'),
  g('bees', 'Beehive', 6, 30, 9, 16, 'Bees look for whoever smells most: milk, oil, a wet coat.', ['More bees', 'Angrier bees'], 'kitchen', 'The Queen', 'Bees move into the bodies and guard them.', true),
  g('records', 'Record thrower', 13, 22, 9, 24, 'Bounces between walls. Best in a narrow trench.', ['Heavier', 'More bounces'], 'gram', 'Greatest Hits', 'In a trench, a record hardly ever stops.')
]
export const G = named(GUNS)
/** Handgun, spade, and so many more */
export const HANDS = 5
export const RANKS = 5
/** Every rank of a gun is worth this much more, and it is a little quicker too. */
export const ranked = (rank: number) => 1 + 0.32 * (rank - 1)

export interface Gift { id: string; name: string; what: string; boss: string }
export const GIFTS: readonly Gift[] = [
  { id: 'share', name: 'Ploughshare', what: 'Opens the ground under every eighth one this gun fells.', boss: 'ploughman' },
  { id: 'pipe', name: 'Organ pipe', what: 'Now and then it stuns whoever stands close.', boss: 'organist' },
  { id: 'boiler', name: 'Boiler', what: 'Hits leave a cloud of steam: wet and slow.', boss: 'roller' },
  { id: 'claw', name: 'Claw', what: 'Pulls the others in towards whoever it hits.', boss: 'mole' },
  { id: 'feather', name: 'Feather', what: 'Jumps on to a second one.', boss: 'flock' },
  { id: 'chain', name: 'Chain of office', what: 'The rest turn on whoever it hits.', boss: 'mayor' },
  { id: 'bulb', name: 'Bulb', what: 'Everyone hits harder on whoever it marked.', boss: 'wheel' }
]

// ---- What you throw

export interface Throw { id: string; name: string; what: string; cost: Cost; reach: number; icon: string; night: number }
const t = (id: string, name: string, cost: Cost, night: number, what: string, reach = 7): Throw => ({ id, name, cost, night, what, reach, icon: 'own:' + id })
export const THROWS: readonly Throw[] = [
  t('petrol', 'Petrol bottle', [0, 0, 1, 2], 1, 'Fire on the ground. Clears bodies, and your fence if you miss.'),
  t('dynamite', 'Dynamite', [0, 0, 4, 3], 2, 'The only thing that closes a grave. Also makes a hole three wide at once.', 5),
  t('alarm', 'Alarm clock', [0, 0, 3, 0], 2, 'Everyone who hears it goes there instead of to you.', 9),
  t('glue', 'Glue pot', [0, 2, 0, 1], 3, 'Stuck feet. The rifle and the log love it.'),
  t('smoke', 'Smoke', [0, 1, 0, 1], 3, 'They lose sight of you. Good for getting home.', 5),
  t('ice', 'Ice bucket', [0, 0, 1, 1], 4, 'Freezes wet zombies. Also turns your moat into a bridge.'),
  t('buried', 'Buried charge', [2, 0, 4, 3], 6, 'Waits for a crowd. Then the ground under it sinks into a wide ditch.', 3)
]
export const T = named(THROWS)

// ---- What you build

export type Tab = 'dig' | 'wall' | 'trap' | 'yard' | 'turret'
export interface Part {
  id: string; name: string; what: string; tab: Tab; icon: string
  cost: Cost
  /** Ticks for one person */
  work: number
  hp: number
  /** You can build it from this night on. */
  night: number
  /** Goes into a ditch, instead of on flat ground */
  hole?: boolean
  /** Only inside another part's light, and only when that one stands */
  needs?: string
  /** Nobody walks through it */
  solid?: boolean
  /** Shots go over it */
  low?: boolean
  /** Bigger than one cell to look at, so leave room behind it */
  wide?: boolean
  power?: boolean
  reach?: number
}
const p = (id: string, name: string, tab: Tab, night: number, cost: Cost, work: number, hp: number, what: string, more: Partial<Part> = {}): Part => ({ id, name, tab, night, cost, work, hp, what, icon: 'own:' + id, ...more })
export const PARTS: readonly Part[] = [
  p('none', '', 'dig', 999, [0, 0, 0, 0], 0, 0, ''),
  p('ditch', 'Ditch', 'dig', 1, [0, 0, 0, 0], 24, 0, 'They fall in and climb out, slowly. Gives two earth. Seven bodies fill one cell.'),
  p('fill', 'Fill it in', 'dig', 1, [2, 0, 0, 0], 12, 0, 'Flat ground again, with whatever lies in it.', { hole: true }),
  p('stakes', 'Stakes', 'dig', 1, [0, 2, 0, 0], 12, 0, 'In a ditch. Hurts who falls in.', { hole: true }),
  p('boards', 'Trench boards', 'dig', 2, [0, 1, 0, 0], 10, 0, 'In a ditch. You walk in it: milk flies over you, and bites come slower.', { hole: true }),
  p('oil', 'Oil', 'dig', 5, [0, 0, 0, 1], 8, 0, 'In a ditch. Any fire lights it. It burns the bodies too.', { hole: true, needs: 'still' }),
  p('plank', 'Plank', 'dig', 2, [0, 1, 0, 0], 8, 0, 'In a ditch. It lies there when one of you is near, and never for them.', { hole: true }),
  p('trapdoor', 'Trapdoor', 'trap', 6, [0, 2, 1, 0], 18, 0, 'Over a ditch. They don’t walk around what they don’t see. Three fall in, then it breaks.', { hole: true }),

  p('bank', 'Earth bank', 'wall', 1, [3, 0, 0, 0], 16, 0, 'Made from what you dug. Cannot be eaten, only climbed.', { icon: 'bank' }),
  p('fence', 'Board fence', 'wall', 1, [0, 1, 0, 0], 10, 90, 'Cheap and quick. You shoot over it. Burns.', { solid: true, low: true, icon: 'fence' }),
  p('gate', 'Gate', 'wall', 1, [0, 3, 1, 0], 18, 190, 'Opens by itself for you. The weak spot you choose yourself.', { solid: true, low: true, icon: 'gate' }),
  p('bags', 'Sandbags', 'wall', 2, [2, 1, 0, 0], 14, 170, 'You shoot over them. They don’t burn.', { solid: true, low: true, icon: 'bags' }),
  p('wire', 'Barbed wire', 'wall', 3, [0, 1, 1, 0], 12, 60, 'Holds and hurts the light ones, tears under the heavy ones.', { icon: 'wire' }),
  p('brick', 'Brick wall', 'wall', 5, [3, 0, 0, 1], 24, 480, 'Strong, and blocks your own shots too.', { solid: true, needs: 'kiln', icon: 'brick' }),
  p('floor', 'Brick floor', 'wall', 7, [2, 0, 0, 0], 12, 0, 'Nothing comes up through it.', { needs: 'kiln' }),
  p('roof', 'Tin roof', 'wall', 8, [0, 1, 2, 0], 14, 0, 'Over anything. Stops milk and birds.'),
  p('hatch', 'Hatch', 'wall', 6, [0, 3, 2, 0], 60, 0, 'Stand on one and you walk under the ground to the next, up to 26 cells away.'),

  p('rake', 'Rake', 'trap', 1, [0, 1, 1, 0], 10, 0, 'Works on everyone, one at a time, for ever.'),
  p('cans', 'Cans on a string', 'trap', 3, [0, 0, 1, 0], 8, 0, 'Shows who you cannot see, and makes them stand still to listen.'),
  p('jaws', 'Jaws', 'trap', 4, [0, 0, 3, 0], 16, 0, 'Holds one big one until you have time for it.'),
  p('spring', 'Spring floor', 'trap', 6, [0, 2, 3, 0], 20, 0, 'Throws them where it points. Into the ditch, for example.'),
  p('log', 'Rolling log', 'trap', 5, [0, 5, 1, 0], 24, 0, 'One long lane, once a night.', { wide: true }),
  p('mine', 'Mine', 'trap', 7, [0, 0, 3, 2], 16, 0, 'For what is too heavy for the rest.'),
  p('hot', 'Hot fence', 'trap', 9, [0, 1, 3, 0], 18, 120, 'Current in wire. Eats fuel while they touch it.', { power: true }),

  p('lamp', 'Lamp', 'yard', 1, [0, 3, 2, 0], 24, 160, 'You can build where there is light, and who was lost comes back here at dawn.', { solid: true, low: true, icon: 'lamp', reach: 9 }),
  p('store', 'Store', 'yard', 1, [0, 8, 4, 0], 45, 320, 'Fills your guns and feeds turrets within ten cells.', { solid: true, wide: true, icon: 'built:store', reach: 10 }),
  p('bench', 'Tool shed', 'yard', 3, [0, 6, 6, 0], 45, 220, 'Everything within ten cells is built and mended twice as fast.', { solid: true, wide: true, icon: 'built:bench', reach: 10 }),
  p('kitchen', 'Kitchen', 'yard', 3, [0, 5, 3, 0], 40, 200, 'Soup heals whoever is near.', { solid: true, wide: true, icon: 'built:kitchen', reach: 4.5 }),
  p('sawmill', 'Sawmill', 'yard', 4, [0, 6, 5, 0], 45, 220, 'Ten more wood every dawn.', { solid: true, wide: true, icon: 'own:sawmill' }),
  p('still', 'Still', 'yard', 4, [0, 4, 6, 0], 45, 140, 'Five more fuel every dawn, and oil for ditches. Blows up well.', { solid: true, wide: true, icon: 'built:still' }),
  p('kiln', 'Kiln', 'yard', 5, [8, 4, 2, 0], 45, 260, 'Brick walls and floors.', { solid: true, wide: true, icon: 'built:kiln' }),
  p('pump', 'Pump', 'yard', 5, [0, 4, 6, 0], 45, 200, 'Fills every ditch that is joined to it.', { solid: true, icon: 'built:pump' }),
  p('power', 'Generator', 'yard', 6, [0, 3, 9, 2], 50, 220, 'Power for what stands within eight cells, and for water next to it. Burns fuel at night.', { solid: true, wide: true, icon: 'built:power', reach: 8 }),
  p('tower', 'Watchtower', 'yard', 6, [0, 10, 3, 0], 55, 260, 'Stand next to it: you reach much farther. They see you too.', { solid: true, wide: true, icon: 'built:tower', reach: 2 }),
  p('ear', 'Listening post', 'yard', 8, [0, 3, 5, 0], 40, 160, 'Shows what moves under the ground, and brings it up.', { solid: true, icon: 'built:ear', reach: 12 }),
  p('bell', 'Bell', 'yard', 7, [0, 5, 6, 0], 40, 260, 'Rings all night. Those who hear it come to this side first.', { solid: true, icon: 'built:bell', reach: 16 }),

  p('nest', 'Rifle nest', 'turret', 2, [2, 4, 5, 0], 36, 170, 'Covers a quarter circle. Point it well.', { solid: true, low: true, wide: true, icon: 'turret:nest', reach: 9 }),
  p('crank', 'Crank gun', 'turret', 4, [0, 4, 8, 0], 40, 180, 'The strongest, as long as somebody stands next to it.', { solid: true, low: true, icon: 'turret:crank', reach: 9 }),
  p('hosegun', 'Water cannon', 'turret', 6, [0, 5, 6, 0], 40, 160, 'Wets and pushes. Does no harm alone.', { solid: true, low: true, needs: 'pump', icon: 'turret:hose', reach: 7 }),
  p('coil', 'Coil', 'turret', 7, [0, 2, 10, 0], 45, 150, 'Jumps between the wet ones. Needs power.', { solid: true, low: true, power: true, icon: 'turret:coil', reach: 5.5 }),
  p('flame', 'Flame pipe', 'turret', 8, [0, 1, 8, 2], 45, 180, 'Short and wide, and drinks fuel. Lights oil, and the bodies too.', { solid: true, low: true, icon: 'turret:flame', reach: 3.6 }),
  p('mortar', 'Mortar', 'turret', 9, [3, 3, 12, 1], 50, 200, 'Far only, where they stand together.', { solid: true, low: true, icon: 'turret:mortar', reach: 15 }),
  p('search', 'Searchlight', 'turret', 8, [0, 3, 8, 0], 40, 140, 'What it lights is hit much harder. It hurts nobody.', { solid: true, low: true, power: true, icon: 'turret:search', reach: 11 }),
  p('net', 'Pigeon net', 'turret', 10, [0, 5, 2, 0], 30, 120, 'Catches birds. That is all, and you will want one.', { solid: true, low: true, wide: true, icon: 'turret:net', reach: 7 }),
  p('catapult', 'Catapult', 'turret', 10, [0, 12, 5, 0], 55, 220, 'Throws bodies. Cleans up and shoots at once.', { solid: true, low: true, wide: true, icon: 'turret:catapult', reach: 14 }),
  p('gram', 'Gramophone', 'turret', 9, [0, 5, 6, 0], 40, 200, 'They stop to listen. Put it where you want them.', { solid: true, low: true, icon: 'turret:gram', reach: 6 })
]
export const P = named(PARTS)
/** What lies in a ditch */
export const DRY = 1, BOARDS = 2, WATER = 3, STAKES = 4, OIL = 5, PLANK = 6, TRAPDOOR = 7
export const FULL = 7
/** Where somebody can reach to dig, build, mend and bury */
export const REACH = 2.6

// ---- What grows and lies there

export const GRASS = 0, STONE = 1, CONCRETE = 2, SEA = 3, SAND = 4, MUD = 5
/** Things in the way, until somebody takes them: trees, wrecks, hedges, rocks, walls of earth */
export const TREE = 1, WRECK = 2, HEDGE = 3, ROCK = 4, EARTHEN = 5, SHED = 6, RIDE = 7
/** What a hit on it gives, how many hits are in it, and how long one takes */
export const FOUND: readonly { name: string; gives: Cost; left: number; work: number }[] = [
  { name: '', gives: [0, 0, 0, 0], left: 0, work: 1 },
  { name: 'Tree', gives: [0, 1, 0, 0], left: 2, work: 14 },
  { name: 'Wreck', gives: [0, 0, 1, 0], left: 2, work: 15 },
  { name: 'Hedge', gives: [0, 1, 0, 0], left: 1, work: 16 },
  { name: 'Rock', gives: [0, 0, 0, 0], left: 99, work: 999 },
  { name: 'Earth', gives: [1, 0, 0, 0], left: 2, work: 7 },
  { name: 'Shed', gives: [0, 1, 1, 0], left: 2, work: 16 },
  { name: 'Ride', gives: [0, 0, 1, 0], left: 2, work: 15 }
]

// ---- People

export interface Habit { id: string; name: string; what: readonly [string, string, string] }
const h = (id: string, name: string, one: string, two: string, three: string): Habit => ({ id, name, what: [one, two, three] })
export const HABITS: readonly Habit[] = [
  h('left', 'Left-handed', 'Dig and build without shooting slower.', 'And do both a fifth quicker.', 'And another fifth.'),
  h('mole', 'Mole', 'Dig one and a half times as fast.', 'Dig twice as fast.', 'Three times, and you feel what moves below.'),
  h('magpie', 'Magpie', 'What falls in the dark comes to you too, from seven cells.', 'From twelve cells.', 'And one tooth in four counts double.'),
  h('mule', 'Mule', 'Of the wood, scrap and fuel that comes to you, one in five counts double.', 'One in three.', 'And your guns hold half more.'),
  h('owl', 'Night owl', 'You see and shoot a cell farther.', 'Two cells.', 'Three, and those in the dark take a fifth more.'),
  h('pyro', 'Pyromaniac', 'Fire does not hurt you.', 'Every fire hurts one and a half times as much.', 'And yours twice as long.'),
  h('boots', 'Wet boots', 'You leave wet ground where you run.', 'It stays wet twice as long.', 'And you run a little faster.'),
  h('butter', 'Butterfingers', 'Now and then you drop a lit bottle when they are close.', 'More often.', 'And it never burns what you built.'),
  h('tidy', 'Tidy mind', 'Every third body you bury is worth a tooth.', 'Every second.', 'Every one.'),
  h('patient', 'Patient', 'Stand still and you hit a quarter harder.', 'A half harder.', 'Three quarters, and they can’t push you.'),
  h('restless', 'Restless', 'Run a tenth faster.', 'A fifth.', 'And you shoot faster while you run.'),
  h('loud', 'Loud', 'They come to you first, and you take a tenth less.', 'A fifth less.', 'A third less.'),
  h('hinges', 'Good with hinges', 'Gates and lamps near you take half the damage.', 'Everything near you takes a third less.', 'Half less.'),
  h('recycler', 'Recycler', 'What falls gives half back.', 'Gives everything back.', 'And one scrap more.'),
  h('arms', 'Long arms', 'Reach a cell farther to build and mend.', 'Two cells.', 'Three, and your guns fill anywhere in the light.'),
  h('grudge', 'Grudge', 'Hit one and a half times as hard whatever kind bit you last.', 'Twice as much.', 'And it heals you.'),
  h('last', 'Last orders', 'Below a third of your health you hit one and a half times as hard.', 'Twice as hard.', 'And you run faster.'),
  h('warm', 'Warm hands', 'Lift people twice as fast.', 'They get up healthy.', 'And whoever is near you heals slowly.'),
  h('plumber', 'Bad plumber', 'Ditches near you fill with water.', 'From twice as far.', 'And water slows them more.'),
  h('static', 'Static', 'Walk past wet ones and they get a shock.', 'A bigger one.', 'And it jumps.')
]
export const HB = named(HABITS)
export const HABIT_SLOTS = 6
/** Two people with these two, close together */
export const PAIRS: readonly { a: string; b: string; name: string; what: string }[] = [
  { a: 'boots', b: 'static', name: 'Live trail', what: 'The whole wet trail gives shocks.' },
  { a: 'loud', b: 'patient', name: 'Look at me', what: 'The patient one hits whoever follows the loud one one and a half times as hard.' },
  { a: 'mole', b: 'arms', name: 'Chain gang', what: 'You dig and build half faster side by side.' },
  { a: 'magpie', b: 'tidy', name: 'Finders, keepers', what: 'Buried bodies give one tooth more.' },
  { a: 'mule', b: 'restless', name: 'Moving day', what: 'You both run a tenth faster.' },
  { a: 'pyro', b: 'butter', name: 'House on fire', what: 'Dropped bottles burn twice as wide.' }
]

export interface Person { id: string; name: string; what: string; gun?: string; unlock: string; hp: number; speed: number }
export const CREW: readonly Person[] = [
  { id: 'watchman', name: 'The Watchman', what: 'Your light reaches two cells farther.', unlock: '', hp: 100, speed: 4.1 },
  { id: 'gardener', name: 'The Gardener', what: 'Digs nearly twice as fast, and the spade hits twice as hard.', unlock: '', hp: 110, speed: 4.1 },
  { id: 'widow', name: 'The Widow', what: 'Starts with a shotgun. They notice her last.', gun: 'shotgun', unlock: '', hp: 90, speed: 4.1 },
  { id: 'plumber', name: 'The Plumber', what: 'Starts with the fire hose. Wet ones take a quarter more from everybody near.', gun: 'hose', unlock: 'Fill 50 cells with water', hp: 105, speed: 4 },
  { id: 'electrician', name: 'The Electrician', what: 'Starts with the spark gun. Whatever you stand next to has power.', gun: 'spark', unlock: 'Kill 40 with a shock', hp: 90, speed: 4.1 },
  { id: 'postwoman', name: 'The Postwoman', what: 'Very fast, and what falls in the dark comes to her from twelve cells. Builds at half speed.', unlock: 'Get 150 teeth that fell in the dark', hp: 85, speed: 5.1 },
  { id: 'baker', name: 'The Baker', what: 'Whoever is near slowly heals, and the kitchen costs nothing.', unlock: 'Eat 300 health worth of soup', hp: 120, speed: 3.9 },
  { id: 'ringer', name: 'The Bell-ringer', what: 'Makes no noise. Alarm clocks ring twice as long.', gun: 'crossbow', unlock: 'Close a grave', hp: 95, speed: 4.2 },
  { id: 'twins', name: 'The Twins', what: 'Two small people. The second shoots everything again, a bit softer, one second later.', unlock: 'Secret: lift somebody 10 times', hp: 70, speed: 4.3 },
  { id: 'gerald', name: 'Gerald', what: 'One of them. Villagers leave him alone, until he bites. Soup does nothing for him.', unlock: 'Secret: be down, and live to see dawn, 5 times', hp: 150, speed: 3.6 }
]
export const WHO = named(CREW)

// ---- Places

export interface Place { id: string; name: string; what: string; unlock: string; graves: number }
export const MAPS: readonly Place[] = [
  { id: 'field', name: 'The Back Field', what: 'Soft earth and five graves. Everything works.', unlock: '', graves: 5 },
  { id: 'beach', name: 'The Beach', what: 'You dig twice as fast. Twice a night the sea comes up.', unlock: 'Reach night 8', graves: 4 },
  { id: 'allotments', name: 'The Allotments', what: 'Hedges, sheds and fences. Good cover, no long shot.', unlock: 'Close 3 graves', graves: 5 },
  { id: 'quarry', name: 'The Quarry', what: 'Stone: only dynamite digs here. Earth comes with the cart.', unlock: 'Use 20 sticks of dynamite', graves: 4 },
  { id: 'fair', name: 'The Fair', what: 'Concrete in the middle, so no ditches there. Power comes for free.', unlock: 'Beat three bosses', graves: 5 },
  { id: 'bog', name: 'The Bog', what: 'Every hole fills with water. Fog every other night.', unlock: 'Win once', graves: 5 },
  { id: 'downstairs', name: 'Downstairs', what: 'All underground. You dig the rooms yourself.', unlock: 'Secret: win twice', graves: 4 }
]
export const M = named(MAPS)

export const LEVELS = [
  { name: 'Evening walk', about: 'Fewer of them. To get to know everybody.' },
  { name: 'Graveyard shift', about: 'As it was meant.' },
  { name: 'Dead serious', about: 'Many more of them.' }
]
