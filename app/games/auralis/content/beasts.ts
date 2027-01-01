import type { ZoneId } from './zones'

export type Role = 'striker' | 'guardian' | 'support'
export type Rank = 'common' | 'rare' | 'champion' | 'world'
/** What a beast can do besides biting, for and against you. `skills.ts` says what each of these does. */
export type Trick = 'bite' | 'venom' | 'charge' | 'screech' | 'shell' | 'mend' | 'flurry' | 'chill' | 'burn' | 'drain' | 'roar' | 'web' | 'quake' | 'sweep' | 'blaze' | 'dark'
export interface Beast {
  id: string
  name: string
  zone: ZoneId
  rank: Rank
  level: number
  role: Role
  /** Health, strength and speed next to an ordinary beast of its level, which has 1 of each */
  tough: number
  fierce: number
  quick: number
  /** What it can do, with the name this beast gives it. Only the first one comes along when it is yours. */
  tricks: [name: string, trick: Trick][]
  /** What it leaves behind, the likely one first */
  drops: string[]
  /** One line in the Aurapedia */
  about: string
  /** How tall it stands in a fight, as a part of the picture */
  size: number
  /** Which way its painting looks */
  /** It hangs in the air, so high above the ground */
  flies?: number
}
type Row = [id: string, name: string, level: number, role: Role, tough: number, fierce: number, quick: number, tricks: Beast['tricks'], drops: string[], size: number, about: string, more?: Partial<Beast>]

const zone = (zone: ZoneId, rows: Row[]): Beast[] => rows.map(([id, name, level, role, tough, fierce, quick, tricks, drops, size, about, more], i) => ({
  id, name, zone, level, role, tough, fierce, quick, tricks, drops, size, about,
  rank: i === rows.length - 1 ? 'champion' : i === rows.length - 2 ? 'rare' : 'common', ...more
}))

/** Seven to a zone: five ordinary ones from weak to strong, a rare one, and the champion. */
export const BEASTS: Beast[] = [
  ...zone('steppe', [
    ['ostrich', 'Wild Ostrich', 1, 'striker', 0.8, 0.8, 1.2, [['Kick', 'bite']], ['feather'], 0.44, 'Runs faster than it thinks. Kicks before it thinks, too.'],
    ['jackal', 'Steppe Jackal', 2, 'striker', 0.85, 1, 1.15, [['Snap', 'flurry']], ['pelt'], 0.3, 'Always hungry, and always laughing about it.'],
    ['viper', 'Grass Viper', 3, 'striker', 0.8, 1.05, 1, [['Venom', 'venom']], ['viperfang'], 0.26, 'You see the grass move. Then you wish you hadn’t.'],
    ['vulture', 'Ringneck Vulture', 4, 'support', 0.95, 0.95, 1, [['Screech', 'screech']], ['feather', 'viperfang'], 0.38, 'It knows how your fight ends and came early for a good seat.', { flies: 0.05 }],
    ['boar', 'Dust Boar', 5, 'guardian', 1.35, 1, 0.8, [['Charge', 'charge']], ['pelt', 'feather'], 0.32, 'A hundred kilos of bad temper with a straight line for a plan.'],
    ['sunlion', 'Sunmane Lion', 5, 'striker', 1.3, 1.3, 1.1, [['Roar', 'roar'], ['Maul', 'bite']], ['pelt', 'viperfang'], 0.4, 'Shows itself at dusk, when its mane looks like the last of the light.'],
    ['thunderhorn', 'Thunderhorn', 6, 'guardian', 2.2, 0.86, 0.8, [['Thunder charge', 'charge'], ['Stamp', 'quake'], ['Bellow', 'roar']], ['pelt', 'viperfang', 'feather'], 0.5, 'When the herd runs, the steppe shakes. When this one runs, the herd gets out of the way.']
  ]),
  ...zone('beach', [
    ['crab', 'Shore Crab', 4, 'guardian', 1.15, 0.85, 0.85, [['Shell up', 'shell']], ['crabshell'], 0.3, 'Walks sideways, fights sideways, and holds a grudge sideways.'],
    ['jellyfish', 'Glow Jellyfish', 5, 'support', 0.85, 1, 0.95, [['Sting', 'venom']], ['glowjelly'], 0.42, 'No brain, no bones, no worries.', { flies: 0.08 }],
    ['gull', 'Robber Gull', 6, 'striker', 0.8, 1.05, 1.3, [['Snatch', 'flurry']], ['pearl', 'crabshell'], 0.36, 'Took a sandwich once. Never looked back.', { flies: 0.1 }],
    ['turtle', 'Reefback Turtle', 7, 'guardian', 1.5, 0.85, 0.7, [['Reef wall', 'shell']], ['crabshell', 'pearl'], 0.36, 'Older than the village. The coral on its back is older than the turtle.'],
    ['sailor', 'Drowned Sailor', 9, 'striker', 1.1, 1.15, 0.95, [['Cold hands', 'chill']], ['glowjelly', 'pearl'], 0.46, 'Still looking for his ship. It lies behind him.'],
    ['mermaid', 'Tide Singer', 9, 'support', 1.2, 1.25, 1.1, [['Lullaby', 'mend'], ['High note', 'screech']], ['pearl', 'glowjelly'], 0.42, 'The fishermen hear her at night. None of them sleeps well, and none of them minds.'],
    ['hermit', 'The Wreck Hermit', 10, 'guardian', 3.2, 1.17, 0.75, [['Hull slam', 'charge'], ['Pull in', 'shell'], ['Breaker', 'sweep']], ['crabshell', 'pearl', 'glowjelly'], 0.54, 'It outgrew every shell on the beach, so it moved into a ship.']
  ]),
  ...zone('boreal', [
    ['bramble', 'Bramble Fox', 8, 'striker', 0.85, 1, 1.25, [['Thorn bite', 'flurry']], ['fur'], 0.3, 'Sleeps in thorns, wakes up in thorns, is mostly thorns.'],
    ['owl', 'Greathorn Owl', 9, 'support', 0.9, 1, 1.1, [['Dead stare', 'screech']], ['owlfeather'], 0.42, 'It turns its head all the way around so it can disapprove of everything.', { flies: 0.06 }],
    ['moose', 'Crowned Moose', 10, 'guardian', 1.4, 0.95, 0.8, [['Antlers', 'charge']], ['antler', 'fur'], 0.52, 'Gentle, until you stand between it and a bush.'],
    ['troll', 'Moss Troll', 12, 'guardian', 1.45, 1.05, 0.75, [['Grow back', 'mend']], ['antler', 'owlfeather'], 0.48, 'Sat down to think forty years ago. You interrupted.'],
    ['bear', 'Grizzly Bear', 13, 'striker', 1.3, 1.2, 0.9, [['Maul', 'bite']], ['fur', 'antler'], 0.46, 'Has never lost an argument about fish.'],
    ['lynx', 'Silver Lynx', 13, 'striker', 1.2, 1.35, 1.35, [['From the dark', 'bite'], ['Claws', 'flurry']], ['fur', 'owlfeather'], 0.34, 'If you see it, it wanted to be seen.'],
    ['elderoak', 'Elderoak', 14, 'guardian', 3.5, 1.25, 0.7, [['Roots', 'web'], ['Falling branch', 'charge'], ['Drink deep', 'mend']], ['antler', 'owlfeather', 'fur'], 0.58, 'One of the Nine became the forest to protect it. The forest forgot the reason.']
  ]),
  ...zone('jungle', [
    ['parrot', 'Tropical Parrot', 12, 'support', 0.8, 0.95, 1.2, [['Repeat after me', 'screech']], ['plume'], 0.34, 'Knows forty words. You would not want your mother to hear any of them.', { flies: 0.08 }],
    ['raptor', 'Moss Raptor', 13, 'striker', 1, 1.15, 1.2, [['Hook claw', 'bite']], ['scale'], 0.34, 'Every jungle trail is a hunting trail. It just depends who walks in front.'],
    ['mantis', 'Orchid Mantis', 15, 'striker', 0.9, 1.3, 1.1, [['Two blades', 'flurry']], ['plume', 'scale'], 0.42, 'The prettiest flower here. It prays before every meal.'],
    ['python', 'Jade Python', 16, 'guardian', 1.35, 1.05, 0.8, [['Coil', 'web']], ['snakeskin', 'scale'], 0.38, 'Gives long hugs. Only long hugs.'],
    ['gorilla', 'Moss Fang Gorilla', 18, 'guardian', 1.5, 1.15, 0.85, [['Drum', 'roar']], ['snakeskin', 'plume'], 0.44, 'Beats its chest so you know where the middle is.'],
    ['jaguar', 'Night Jaguar', 18, 'striker', 1.25, 1.4, 1.35, [['Drop from above', 'bite'], ['Shadow', 'dark']], ['snakeskin', 'scale'], 0.34, 'The black between the leaves, looking back.'],
    ['serpent', 'The Feathered Serpent', 19, 'striker', 3.7, 1.35, 0.95, [['Plume storm', 'sweep'], ['Coil', 'web'], ['Sun gaze', 'blaze']], ['plume', 'snakeskin', 'scale'], 0.58, 'They built a temple for it. It never asked for one, but it stayed.']
  ]),
  ...zone('dark', [
    ['wisp', 'Will-o’-the-Wisp', 17, 'support', 0.75, 1.1, 1.3, [['Lead astray', 'dark']], ['gravedust'], 0.26, 'A little light for a lost traveller. It is why they are lost.', { flies: 0.14 }],
    ['hound', 'Grave Hound', 18, 'striker', 1, 1.15, 1.2, [['Worry', 'flurry']], ['oldbone'], 0.34, 'Good dog. Dead dog. Still a good dog, if you ask its owner. Also dead.'],
    ['widow', 'Web Widow', 20, 'striker', 1.05, 1.15, 1, [['Wrap', 'web']], ['silk', 'gravedust'], 0.38, 'Eight legs, eight eyes, and no interest in your excuses.'],
    ['rustknight', 'Rusted Knight', 21, 'guardian', 1.45, 1.1, 0.8, [['Old oath', 'shell']], ['oldbone', 'silk'], 0.48, 'Nobody is inside. He swore to hold this path, and that turned out to be enough.'],
    ['golem', 'Stone Guardian', 23, 'guardian', 1.6, 1.1, 0.7, [['Ground blow', 'quake']], ['gravedust', 'oldbone'], 0.48, 'Made to protect the grove. Something turned it around, and now it protects the dark.'],
    ['moth', 'Moon Moth', 23, 'support', 1.2, 1.3, 1.25, [['Silver dust', 'mend'], ['Wings', 'dark']], ['silk', 'gravedust'], 0.44, 'It flies to the moon every night and comes back disappointed.', { flies: 0.1 }],
    ['ladylantern', 'Lady Lantern', 24, 'support', 3.9, 1.5, 0.95, [['Put out the light', 'dark'], ['Cold lantern', 'drain'], ['Wail', 'screech']], ['silk', 'gravedust', 'oldbone'], 0.56, 'She lights the way for the dead. Lately she has been collecting the living too.', { flies: 0.03 }]
  ]),
  ...zone('desert', [
    ['scorpion', 'Desert Scorpion', 22, 'striker', 1.05, 1.15, 1, [['Sting', 'venom']], ['stinger'], 0.34, 'Two claws to hold you, one sting to explain why.'],
    ['lizard', 'Frill Lizard', 23, 'striker', 0.95, 1.1, 1.3, [['Frill', 'screech']], ['frill'], 0.34, 'Opens its collar to look huge. It works, every time, on everybody.'],
    ['sandgolem', 'Sand Golem', 25, 'guardian', 1.6, 1, 0.75, [['Pour away', 'mend']], ['frill', 'linen'], 0.46, 'Cut it in two and you have a beach.'],
    ['djinn', 'Dust Djinn', 26, 'support', 0.95, 1.3, 1.15, [['Whirlwind', 'sweep']], ['linen', 'stinger'], 0.5, 'Three wishes. It has three wishes, and you are in all of them.', { flies: 0.06 }],
    ['tombguard', 'Tomb Guard', 28, 'guardian', 1.4, 1.2, 0.9, [['Judgement', 'charge']], ['linen', 'frill'], 0.5, 'Weighs your heart. Then weighs the rest of you, for the throwing.'],
    ['phoenix', 'Phoenix', 28, 'support', 1.3, 1.45, 1.2, [['Rise again', 'mend'], ['Wingfire', 'burn']], ['stinger', 'frill'], 0.48, 'Every five hundred years it starts over. You caught it on a good day.', { flies: 0.1 }],
    ['sandworm', 'The Ancient Sandworm', 29, 'striker', 4, 1.42, 0.8, [['Swallow', 'bite'], ['Under your feet', 'quake'], ['Sandstorm', 'sweep']], ['linen', 'stinger', 'frill'], 0.56, 'The dunes move at night. This is what moves them.']
  ]),
  ...zone('tundra', [
    ['frostwolf', 'Frost Fang Wolf', 27, 'striker', 1, 1.2, 1.25, [['Cold bite', 'chill']], ['frostfang'], 0.38, 'The pack is already behind you. This one is only the polite one.'],
    ['harpy', 'Snow Owl Harpy', 28, 'support', 0.95, 1.2, 1.2, [['Ice scream', 'screech']], ['down'], 0.48, 'Half owl, half woman, and both halves have had enough of visitors.'],
    ['walrus', 'Tusked Walrus', 30, 'guardian', 1.65, 1.05, 0.7, [['Body slam', 'charge']], ['ivory', 'down'], 0.4, 'Two tonnes of comfort, and then you stepped on the ice next to it.'],
    ['icegolem', 'Ice Golem', 31, 'guardian', 1.65, 1.1, 0.75, [['Freeze over', 'shell']], ['frostfang', 'ivory'], 0.48, 'Will melt one day. It is in no hurry.'],
    ['wight', 'Frost Wight', 33, 'striker', 1.2, 1.35, 1, [['Take your warmth', 'drain']], ['down', 'ivory'], 0.48, 'A climber who nearly made it. Ask him about it, he has time.'],
    ['aurorafox', 'Aurora Fox', 33, 'support', 1.3, 1.4, 1.4, [['Northern light', 'mend'], ['Many tails', 'flurry']], ['frostfang', 'down'], 0.34, 'When the sky dances, this is what it dances with.'],
    ['hoarfrost', 'Hoarfrost', 34, 'striker', 4.3, 1.55, 0.9, [['Frost breath', 'sweep'], ['Deep winter', 'chill'], ['Tail', 'quake']], ['ivory', 'frostfang', 'down'], 0.6, 'The last of the white dragons. It sleeps on the only warm thing in the north and will not say what it is.']
  ]),
  ...zone('arena', [
    ['scissor', 'Scissor', 32, 'striker', 1.1, 1.2, 1.1, [['Arm blade', 'flurry']], ['brokenblade'], 0.54, 'One arm is a blade. Shaking hands is not his thing.'],
    ['thraex', 'Thraex', 34, 'striker', 1.15, 1.3, 1.15, [['Round the shield', 'bite']], ['brokenblade', 'redsilk'], 0.54, 'His sword is bent on purpose. It goes around your shield.'],
    ['hoplomachus', 'Hoplomachus', 35, 'guardian', 1.4, 1.2, 0.95, [['Spear wall', 'shell']], ['bronze', 'brokenblade'], 0.54, 'Spear, small shield, no small talk.'],
    ['retiarius', 'Retiarius', 37, 'support', 1.2, 1.35, 1.2, [['Net', 'web']], ['redsilk', 'bronze'], 0.54, 'Fishes for people. The crowd brings the chips.'],
    ['secutor', 'Secutor', 39, 'guardian', 1.55, 1.35, 1, [['Chase', 'charge']], ['bronze', 'redsilk'], 0.54, 'The name means “he who follows”. Walking away is not a plan.'],
    ['murmillo', 'Murmillo the Unbeaten', 39, 'guardian', 1.6, 1.5, 1.05, [['Big shield', 'shell'], ['Finish it', 'bite']], ['redsilk', 'bronze'], 0.56, 'Two hundred fights, no defeats. He only comes out when the crowd asks for him by name.'],
    ['velith', 'Velith of the Flames', 41, 'striker', 4.2, 1.06, 1, [['Pillar of fire', 'blaze'], ['Burn it all', 'burn'], ['Ashes to ashes', 'drain'], ['Second sun', 'sweep']], ['bronze', 'redsilk', 'brokenblade'], 0.6, 'First of the Nine, and the one who broke the world. He would like you to know that he had his reasons.']
  ]),
  // Four that come to whoever is there. They are as strong as the people in front of them.
  ...([
    ['kraken', 'The Kraken', 'beach', 'guardian', [['Undertow', 'sweep'], ['Ink', 'dark'], ['Crush', 'web']], 0.66, 'The sea has a fist, and this is it.'],
    ['roc', 'The Storm Roc', 'steppe', 'striker', [['Downdraught', 'sweep'], ['Lightning', 'blaze'], ['Talons', 'bite']], 0.64, 'You thought it was getting dark.'],
    ['bonecolossus', 'The Bone Colossus', 'dark', 'guardian', [['Graveyard shift', 'quake'], ['Rib cage', 'web'], ['Fall apart', 'mend']], 0.68, 'Everybody who was ever buried here, standing up together.'],
    ['embertitan', 'The Ember Titan', 'desert', 'striker', [['Meteor', 'blaze'], ['Magma', 'burn'], ['Stamp', 'quake']], 0.68, 'A mountain that got up.']
  ] as [string, string, ZoneId, Role, Beast['tricks'], number, string][]).map(([id, name, zone, role, tricks, size, about]): Beast => ({
    id, name, zone, role, tricks, size, about, rank: 'world', level: 0, tough: 7, fierce: 1.35, quick: 0.9, drops: [], ...id === 'roc' && { flies: 0.06 }
  }))
]
const byId = new Map(BEASTS.map(beast => [beast.id, beast]))
export const beastOf = (id: string) => byId.get(id)
export const beastsOf = (zone: ZoneId) => BEASTS.filter(beast => beast.zone === zone && beast.rank !== 'world')
export const WORLD_BOSSES = BEASTS.filter(beast => beast.rank === 'world')
