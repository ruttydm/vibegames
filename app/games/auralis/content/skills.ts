import type { Trick } from './beasts'
import type { ClassId } from './items'

/** Who feels it: one enemy, all of them, yourself, whoever of yours needs it most, all of yours, or only your beasts */
export type Who = 'foe' | 'foes' | 'self' | 'low' | 'all' | 'beasts'
/** What stays on somebody for a while */
export type State = 'burn' | 'mend' | 'shield' | 'slow' | 'haste' | 'stun' | 'weak' | 'open' | 'might' | 'taunt' | 'dodge' | 'thorns'
export type Effect = { who: Who } & (
  /** `power` counts in the attack of whoever does it. `finish`: that many times harder on somebody below 35%. */
  | { do: 'hit'; power: number; times?: number; finish?: number; drain?: number }
  | { do: 'heal'; power: number }
  /** Burning, mending and shields have a power in all; the others a part, like 0.2 for a fifth. */
  | { do: State; power: number; secs: number }
  | { do: 'clean' | 'rush' | 'mana'; power: number }
)
/** When it does this by itself. `n` is a part of 1. */
export type When = 'always' | 'hurt' | 'foe-low' | 'foe-high' | 'rich' | 'crowd' | 'never'
export interface Skill {
  id: string
  name: string
  about: string
  /** Level at which you learn it */
  level: number
  cost: number
  /** Seconds: to do it, and until it's ready again */
  cast: number
  cool: number
  does: Effect[]
  when: When
  /** For the painter */
  look: string
  /** The colour of its light in the fight */
  glow: string
}
const skill = (id: string, name: string, level: number, cost: number, cast: number, cool: number, when: When, glow: string, does: Effect[], about: string, look: string): Skill => ({ id, name, level, cost, cast, cool, when, glow, does, about, look })

const FIRE = '#ff8a3c', WATER = '#58c8e6', BRONZE = '#ffc15a', GREEN = '#9fd45a'
/** Nine for each class, in the order you learn them */
export const SKILLS: Record<ClassId, Skill[]> = {
  mage: [
    skill('fireball', 'Fireball', 1, 16, 1.3, 0, 'always', FIRE, [{ do: 'hit', who: 'foe', power: 1.9 }], 'The classic. Point, burn, repeat.', 'a swirling ball of fire'),
    skill('kindle', 'Kindle', 2, 14, 0, 9, 'always', FIRE, [{ do: 'burn', who: 'foe', power: 2.5, secs: 8 }], 'A small flame that won’t go out for eight seconds.', 'a small flame catching on a dark twig, sparks flying'),
    skill('flameshield', 'Flame shield', 4, 20, 0, 16, 'hurt', FIRE, [{ do: 'shield', who: 'self', power: 2.8, secs: 8 }], 'A wall of fire between you and them. It catches what they throw.', 'a round shield made of flames'),
    skill('emberring', 'Ember ring', 6, 24, 0.8, 8, 'crowd', FIRE, [{ do: 'hit', who: 'foes', power: 1.35 }], 'Fire in every direction. Warn your friends.', 'an expanding ring of fire seen at an angle'),
    skill('cauterise', 'Cauterise', 9, 24, 0, 18, 'hurt', '#ffd08a', [{ do: 'heal', who: 'self', power: 3 }], 'It hurts, and then it’s closed.', 'a glowing hand with warm golden fire closing a line of light'),
    skill('meteor', 'Meteor strike', 13, 38, 2.2, 20, 'foe-high', FIRE, [{ do: 'hit', who: 'foe', power: 4.3 }, { do: 'stun', who: 'foe', power: 1, secs: 1 }], 'Takes a while to arrive. They look up too late.', 'a burning meteor falling diagonally'),
    skill('smokestep', 'Smoke step', 18, 8, 0, 22, 'hurt', '#c9b8a8', [{ do: 'dodge', who: 'self', power: 1, secs: 2.5 }, { do: 'mana', who: 'self', power: 20 }], 'You were there. Now only the smoke is.', 'a hooded figure dissolving into grey smoke with embers'),
    skill('phoenixburst', 'Phoenix burst', 24, 42, 1.6, 30, 'foe-high', FIRE, [{ do: 'hit', who: 'foes', power: 2.7 }, { do: 'heal', who: 'self', power: 2.2 }], 'Burns them, warms you.', 'a phoenix of flame with spread wings'),
    skill('inferno', 'Inferno', 30, 40, 0, 60, 'foe-high', '#ff5a2a', [{ do: 'might', who: 'self', power: 0.35, secs: 12 }, { do: 'burn', who: 'foes', power: 3.2, secs: 12 }], 'For twelve seconds, everything is fuel.', 'a roaring column of fire')
  ],
  gladiator: [
    skill('shieldbash', 'Shield bash', 1, 16, 0, 7, 'always', BRONZE, [{ do: 'hit', who: 'foe', power: 1.5 }, { do: 'stun', who: 'foe', power: 1, secs: 0.8 }], 'The round side also hurts.', 'a round bronze shield slamming forward with a burst of light'),
    skill('bleedingcut', 'Bleeding cut', 2, 14, 0, 9, 'always', '#e2553c', [{ do: 'hit', who: 'foe', power: 0.8 }, { do: 'burn', who: 'foe', power: 2.1, secs: 9 }], 'Small cut, long story.', 'a sword slash as a crescent of red light'),
    skill('raiseshield', 'Raise shield', 4, 18, 0, 16, 'hurt', BRONZE, [{ do: 'shield', who: 'self', power: 3.3, secs: 8 }], 'Stand behind it. That is all there is to it.', 'a round bronze shield with a sun emblem, glowing at its rim'),
    skill('whirl', 'Whirl', 6, 22, 0, 8, 'crowd', BRONZE, [{ do: 'hit', who: 'foes', power: 1.4 }], 'One turn, everybody gets some.', 'a spinning ring of sword blades in motion'),
    skill('crowdroar', 'Roar of the crowd', 9, 12, 0, 14, 'foe-high', '#ffd98a', [{ do: 'taunt', who: 'foes', power: 1, secs: 6 }, { do: 'weak', who: 'foes', power: 0.2, secs: 6 }], 'Everybody looks at you, and hits softer. Your friends say thanks.', 'a raised fist in front of a shining golden crowd'),
    skill('secondwind', 'Second wind', 13, 18, 0, 28, 'hurt', '#ffe3ae', [{ do: 'heal', who: 'self', power: 3.8 }], 'You weren’t done yet.', 'a glowing heart-shaped flame inside a bronze breastplate'),
    skill('netthrow', 'Net throw', 18, 22, 0, 24, 'foe-high', '#d9c9a0', [{ do: 'stun', who: 'foe', power: 1, secs: 2.5 }, { do: 'slow', who: 'foe', power: 0.3, secs: 6 }], 'Borrowed from the Retiarius. He wants it back.', 'a weighted throwing net opening in the air'),
    skill('finishingblow', 'Finishing blow', 24, 28, 0, 12, 'foe-low', '#ff6a3a', [{ do: 'hit', who: 'foe', power: 2.2, finish: 2.4 }], 'Hits like a cart when they’re already falling.', 'a sword plunging down with a flash of red and gold light'),
    skill('favour', 'The crowd’s favour', 30, 30, 0, 60, 'foe-high', BRONZE, [{ do: 'haste', who: 'self', power: 0.35, secs: 12 }, { do: 'might', who: 'self', power: 0.2, secs: 12 }], 'They shout your name and your arms believe it.', 'a laurel wreath shining like the sun with falling petals')
  ],
  tidecaller: [
    skill('waterlance', 'Water lance', 1, 15, 1.2, 0, 'always', WATER, [{ do: 'hit', who: 'foe', power: 1.75 }], 'Water is soft, unless it’s in a hurry.', 'a spear of bright water flying diagonally'),
    skill('soothingrain', 'Soothing rain', 2, 18, 1, 4, 'hurt', '#a8ecd6', [{ do: 'heal', who: 'low', power: 2.6 }], 'For whoever needs it most.', 'soft glowing raindrops falling into an open hand'),
    skill('undertow', 'Undertow', 4, 14, 0, 9, 'foe-high', WATER, [{ do: 'hit', who: 'foe', power: 1 }, { do: 'slow', who: 'foe', power: 0.35, secs: 6 }], 'It pulls at the ankles.', 'a dark blue whirlpool seen from above'),
    skill('breaker', 'Breaking wave', 6, 24, 0.8, 8, 'crowd', WATER, [{ do: 'hit', who: 'foes', power: 1.35 }], 'The sea came along today.', 'a curling breaking wave with white foam'),
    skill('tidalwall', 'Tidal wall', 9, 22, 0, 12, 'hurt', '#8fd8e8', [{ do: 'shield', who: 'low', power: 3.1, secs: 8 }], 'A wall of water around a friend.', 'a dome-shaped wall of water with light inside'),
    skill('drowningsong', 'Drowning song', 13, 24, 0, 12, 'always', '#7a8fe0', [{ do: 'burn', who: 'foe', power: 3.7, secs: 10 }, { do: 'weak', who: 'foe', power: 0.15, secs: 10 }], 'They hear the sea, and then only the sea.', 'a spiral seashell giving off dark blue rings of sound'),
    skill('clearwater', 'Clear water', 18, 24, 0, 16, 'hurt', '#c4f4ea', [{ do: 'clean', who: 'all', power: 1 }, { do: 'mend', who: 'all', power: 2, secs: 8 }], 'Washes off whatever they put on you.', 'a clear spring bubbling up between smooth stones'),
    skill('springtide', 'Spring tide', 24, 42, 1.6, 26, 'hurt', '#9ff0dc', [{ do: 'heal', who: 'all', power: 3.3 }], 'The water rises, and everybody with it.', 'a fountain of silver and green water rising in an arc with pearls'),
    skill('moonpull', 'Moonpull', 30, 40, 0, 60, 'foe-high', '#dfe6ff', [{ do: 'might', who: 'all', power: 0.2, secs: 12 }, { do: 'haste', who: 'all', power: 0.2, secs: 12 }], 'The moon moves oceans. You will do.', 'a full silver moon pulling up a column of sea water')
  ],
  warden: [
    skill('aimedshot', 'Aimed shot', 1, 16, 1.3, 0, 'always', GREEN, [{ do: 'hit', who: 'foe', power: 1.8 }], 'Breathe in. Let go. That was it.', 'a glowing arrow flying diagonally'),
    skill('fetch', 'Fetch!', 2, 16, 0, 8, 'always', '#ffcf7a', [{ do: 'rush', who: 'beasts', power: 1.7 }], 'Your beasts strike at once, and hard.', 'a leaping wolf made of amber light'),
    skill('mendbeast', 'Good boy', 4, 18, 0, 12, 'hurt', '#c9f09a', [{ do: 'heal', who: 'beasts', power: 3.2 }, { do: 'heal', who: 'self', power: 1 }], 'Who’s a good boy? Everybody is. Also the scorpion.', 'a glowing green paw print with small leaves'),
    skill('arrowrain', 'Rain of arrows', 6, 24, 0.8, 8, 'crowd', GREEN, [{ do: 'hit', who: 'foes', power: 1.3 }], 'Up, and then down, on everybody.', 'many glowing arrows raining down'),
    skill('huntersmark', 'Hunter’s mark', 9, 12, 0, 14, 'foe-high', '#ff9a5a', [{ do: 'open', who: 'foe', power: 0.2, secs: 10 }], 'Everybody knows now where to hit.', 'a glowing orange circular mark like a claw print inside a ring'),
    skill('snare', 'Snare', 13, 20, 0, 20, 'foe-high', '#cbb57a', [{ do: 'stun', who: 'foe', power: 1, secs: 2 }], 'Rope, branch, patience.', 'a rope snare loop with glowing green knots'),
    skill('thornskin', 'Thorn skin', 18, 22, 0, 18, 'hurt', GREEN, [{ do: 'shield', who: 'self', power: 2.4, secs: 8 }, { do: 'thorns', who: 'self', power: 0.4, secs: 8 }], 'Whoever hits you will regret it, a little.', 'a shield of woven thorny branches'),
    skill('packcall', 'Call of the pack', 24, 30, 0, 30, 'foe-high', '#ffdf9a', [{ do: 'haste', who: 'all', power: 0.3, secs: 10 }], 'One howl, and everybody runs faster.', 'a howling wolf head in front of a moon'),
    skill('stampede', 'Stampede', 30, 44, 1.4, 40, 'foe-high', GREEN, [{ do: 'hit', who: 'foes', power: 3.5 }, { do: 'stun', who: 'foes', power: 1, secs: 1 }], 'You don’t know all of them. They came anyway.', 'a herd of charging beasts made of green and amber light')
  ]
}
/** What you do when nothing else is ready. A strike gives the gladiator courage. */
export const BASIC: Record<ClassId, { name: string; power: number; secs: number; gives: number; regen: number; glow: string; /** It flies, or you walk up to them */ far: boolean }> = {
  mage: { name: 'Spark', power: 0.75, secs: 1.5, gives: 0, regen: 4, glow: FIRE, far: true },
  gladiator: { name: 'Cut', power: 1, secs: 1.5, gives: 7, regen: 1.2, glow: BRONZE, far: false },
  tidecaller: { name: 'Splash', power: 0.75, secs: 1.5, gives: 0, regen: 4, glow: WATER, far: true },
  warden: { name: 'Arrow', power: 0.8, secs: 1.5, gives: 2, regen: 2.8, glow: GREEN, far: true }
}
export const CLASS_NAMES: Record<ClassId, { name: string; line: string; mana: string; about: string }> = {
  mage: { name: 'Fire Mage', line: 'Burns fast, breaks fast', mana: 'Mana', about: 'The hardest hits of all, from a safe distance. Finish it before it reaches you.' },
  gladiator: { name: 'Gladiator', line: 'Stands in front', mana: 'Courage', about: 'Takes the blows for everybody. Courage grows with every strike you land.' },
  tidecaller: { name: 'Tidecaller', line: 'Nobody falls today', mana: 'Mana', about: 'Heals and shields, slows and drowns. Everybody wants one at their side.' },
  warden: { name: 'Beastwarden', line: 'Never alone', mana: 'Focus', about: 'Starts with a jackal of your own, and later fights with two beasts at once.' }
}

/** What beasts do. Slow ones can be stopped with a stun, or caught on a shield: watch the bar under their name. */
export const TRICKS: Record<Trick, Omit<Skill, 'id' | 'name' | 'level' | 'cost' | 'when' | 'look' | 'about'> & { when?: When; about: string }> = {
  bite: { cast: 1.2, cool: 9, glow: '#ffd9b0', about: 'a hard hit', does: [{ do: 'hit', who: 'foe', power: 2.1 }] },
  venom: { cast: 0.8, cool: 11, glow: '#a8d84a', about: 'poison for 8 seconds', does: [{ do: 'burn', who: 'foe', power: 2.4, secs: 8 }] },
  charge: { cast: 2, cool: 13, glow: '#ffe2a8', about: 'a slow, heavy hit that stuns', does: [{ do: 'hit', who: 'foe', power: 2.3 }, { do: 'stun', who: 'foe', power: 1, secs: 1 }] },
  screech: { cast: 1, cool: 14, glow: '#d8d0ff', about: 'everybody opposite hits softer', does: [{ do: 'weak', who: 'foes', power: 0.2, secs: 6 }] },
  shell: { cast: 0, cool: 14, glow: '#9fd0e8', when: 'hurt', about: 'a shield for who needs it', does: [{ do: 'shield', who: 'low', power: 2.4, secs: 6 }] },
  mend: { cast: 1.6, cool: 15, glow: '#b8f0b0', when: 'hurt', about: 'heals who needs it', does: [{ do: 'heal', who: 'low', power: 2.4 }] },
  flurry: { cast: 0, cool: 9, glow: '#ffe8c8', about: 'three quick hits', does: [{ do: 'hit', who: 'foe', power: 0.7, times: 3 }] },
  chill: { cast: 1, cool: 11, glow: '#a8e4ff', about: 'a cold hit that slows', does: [{ do: 'hit', who: 'foe', power: 1.1 }, { do: 'slow', who: 'foe', power: 0.3, secs: 6 }] },
  burn: { cast: 1.4, cool: 12, glow: FIRE, about: 'sets everybody on fire', does: [{ do: 'burn', who: 'foes', power: 2.6, secs: 8 }] },
  drain: { cast: 1.4, cool: 12, glow: '#c88ae0', about: 'takes health and keeps it', does: [{ do: 'hit', who: 'foe', power: 1.7, drain: 0.7 }] },
  roar: { cast: 0.6, cool: 16, glow: '#ffb56a', about: 'its side hits harder', does: [{ do: 'might', who: 'all', power: 0.2, secs: 8 }] },
  web: { cast: 1.2, cool: 13, glow: '#e8eef4', about: 'holds and slows', does: [{ do: 'stun', who: 'foe', power: 1, secs: 0.8 }, { do: 'slow', who: 'foe', power: 0.35, secs: 5 }] },
  quake: { cast: 2.2, cool: 15, glow: '#e0c090', about: 'hits everybody off their feet', does: [{ do: 'hit', who: 'foes', power: 1.6 }, { do: 'stun', who: 'foes', power: 1, secs: 0.6 }] },
  sweep: { cast: 1.8, cool: 12, glow: '#d8f0ff', about: 'hits everybody', does: [{ do: 'hit', who: 'foes', power: 1.7 }] },
  blaze: { cast: 2.6, cool: 17, glow: '#ff6a2a', about: 'very slow, very hard', does: [{ do: 'hit', who: 'foe', power: 3.6 }] },
  dark: { cast: 1, cool: 14, glow: '#8a7ad0', about: 'softer hits, and more to take', does: [{ do: 'weak', who: 'foes', power: 0.15, secs: 6 }, { do: 'open', who: 'foes', power: 0.12, secs: 6 }] }
}
const byId = new Map(Object.values(SKILLS).flat().map(skill => [skill.id, skill]))
export const skillOf = (id: string) => byId.get(id)
