import { ZONES, type ZoneId } from './zones'

export type ClassId = 'mage' | 'gladiator' | 'tidecaller' | 'warden'
export const SLOTS = ['head', 'body', 'feet', 'weapon', 'amulet', 'ring'] as const
export type Slot = typeof SLOTS[number]
/** Cloth for the mage and the tidecaller, mail for the gladiator and the warden */
export type Weight = 'cloth' | 'mail'
export interface Gear { kind: 'gear'; id: string; name: string; zone: ZoneId; slot: Slot; /** Who can use it; anybody when it says nothing */ weight?: Weight; class?: ClassId; /** Only from a champion, with something of its own */ gift?: Gift; about?: string }
export interface Material { kind: 'material'; id: string; name: string; zone: ZoneId; /** Picked or mined on the map instead of taken from a beast */ node?: 'herb' | 'ore'; about: string }
export interface Supply { kind: 'supply'; id: string; name: string; price: number; about: string; /** Drunk in a fight */ drink?: 'health' | 'mana'; /** For a beast: how much it likes it */ food?: number }
export type Item = Gear | Material | Supply
/** What a champion's own piece does, besides what every piece of its kind does */
export type Gift = 'thunder' | 'tides' | 'regrowth' | 'sunfire' | 'lantern' | 'burrow' | 'winter' | 'ninth'

export const CLASS_WEIGHT: Record<ClassId, Weight> = { mage: 'cloth', tidecaller: 'cloth', gladiator: 'mail', warden: 'mail' }
export const CLASS_WEAPON: Record<ClassId, string> = { mage: 'staff', gladiator: 'sword', tidecaller: 'trident', warden: 'bow' }

type Names = [staff: string, sword: string, trident: string, bow: string, hood: string, robe: string, boots: string, helm: string, cuirass: string, greaves: string, amulet: string, ring: string]
interface Shelf { set: string; names: Names; /** Two from the ground, three from beasts */ materials: [id: string, name: string, about: string, node?: 'herb' | 'ore'][]; gift: [id: string, name: string, slot: 'amulet' | 'ring', gift: Gift, about: string] }

/** Eighteen pieces a zone: a weapon for each class, two suits, an amulet, a ring, five materials and what the champion leaves. */
export const SHELVES: Record<ZoneId, Shelf | undefined> = {
  town: undefined,
  steppe: {
    set: 'Wayfarer', names: ['Wayfarer’s staff', 'Herder’s blade', 'Hay fork', 'Shepherd’s bow', 'Straw hood', 'Traveller’s robe', 'Long-road boots', 'Leather cap', 'Hide jerkin', 'Dusty greaves', 'Cowbell charm', 'Braided grass ring'],
    materials: [['feather', 'Long feather', 'From a bird that can’t fly and won’t discuss it'], ['pelt', 'Jackal pelt', 'Smells like it’s still hungry'], ['viperfang', 'Viper fang', 'Handle by the blunt end'], ['sweetgrass', 'Sweetgrass', 'Chew it, burn it or weave it', 'herb'], ['copper', 'Copper lump', 'Green outside, red inside', 'ore']],
    gift: ['thunderband', 'Thunder band', 'ring', 'thunder', 'Every fifth hit strikes twice.']
  },
  beach: {
    set: 'Tidewrack', names: ['Driftwood staff', 'Cutlass', 'Fisher’s trident', 'Whalebone bow', 'Oilskin hood', 'Saltcloth robe', 'Wading boots', 'Diver’s helm', 'Crabshell cuirass', 'Barnacle greaves', 'Amber drop', 'Pearl ring'],
    materials: [['crabshell', 'Crab shell', 'Harder than your sword, on a bad day'], ['glowjelly', 'Glow jelly', 'Wobbles. Still glowing'], ['pearl', 'Pearl', 'An oyster’s worst memory'], ['kelp', 'Red kelp', 'The sea’s own rope', 'herb'], ['coral', 'Red coral', 'A whole town, once', 'ore']],
    gift: ['tidestone', 'Tidestone', 'amulet', 'tides', 'Comes and goes: every ten seconds, health or mana flows back.']
  },
  boreal: {
    set: 'Pinewarden', names: ['Knotted pine staff', 'Woodcutter’s falchion', 'Icewater trident', 'Yew longbow', 'Fox-lined hood', 'Mossgreen robe', 'Fur boots', 'Antler helm', 'Bark cuirass', 'Hunter’s greaves', 'Resin amulet', 'Ring of roots'],
    materials: [['fur', 'Thick fur', 'Warm, and it was warm for somebody else first'], ['antler', 'Piece of antler', 'They drop them every year. This one needed help'], ['owlfeather', 'Owl feather', 'Makes no sound at all'], ['resin', 'Pine resin', 'Sticks to everything, for ever', 'herb'], ['iron', 'Iron ore', 'Honest and heavy', 'ore']],
    gift: ['oakheart', 'Heart of oak', 'amulet', 'regrowth', 'You heal a little with every breath, also in a fight.']
  },
  jungle: {
    set: 'Canopy', names: ['Orchid staff', 'Jade machete', 'Rainwater trident', 'Vine bow', 'Leaf hood', 'Plume robe', 'Vine sandals', 'Raptor helm', 'Scale cuirass', 'Python greaves', 'Jade idol', 'Parrot-eye ring'],
    materials: [['scale', 'Raptor scale', 'Mossy on one side'], ['plume', 'Bright plume', 'Louder than most feathers'], ['snakeskin', 'Snakeskin', 'It left in a hurry and forgot this'], ['orchid', 'Night orchid', 'Opens for nobody in particular', 'herb'], ['jade', 'Raw jade', 'Cool in the hand, also at noon', 'ore']],
    gift: ['suneye', 'Eye of the serpent', 'ring', 'sunfire', 'Your lucky hits set things on fire.']
  },
  dark: {
    set: 'Gravewatch', names: ['Lantern staff', 'Gravedigger’s edge', 'Blackwater trident', 'Widow’s bow', 'Mourner’s hood', 'Shroud robe', 'Silent boots', 'Rusted helm', 'Oathkeeper’s plate', 'Crypt greaves', 'Silver locket', 'Bone ring'],
    materials: [['gravedust', 'Grave dust', 'Somebody you used to know, perhaps'], ['oldbone', 'Old bone', 'The hound wants it back'], ['silk', 'Widow silk', 'Stronger than rope and much harder to put down'], ['nightshade', 'Nightshade', 'Pretty. Wash your hands', 'herb'], ['silver', 'Silver ore', 'Things here don’t like it, which is the idea', 'ore']],
    gift: ['lantern', 'The little lantern', 'amulet', 'lantern', 'Once a fight, when you would fall, you don’t.']
  },
  desert: {
    set: 'Sunscorch', names: ['Sunstone staff', 'Scimitar', 'Oasis trident', 'Horn bow', 'Sand veil', 'Caravan robe', 'Dune slippers', 'Jackal helm', 'Linen-bound plate', 'Bronze greaves', 'Scarab amulet', 'Glass ring'],
    materials: [['stinger', 'Stinger', 'Empty. Almost certainly'], ['frill', 'Frill skin', 'Folds flat, opens loud'], ['linen', 'Tomb linen', 'Used once'], ['sage', 'Desert sage', 'Grows where nothing else would dare', 'herb'], ['sunglass', 'Sunglass', 'Sand that met lightning', 'ore']],
    gift: ['wormtooth', 'Worm tooth', 'ring', 'burrow', 'The weaker they get, the harder you hit.']
  },
  tundra: {
    set: 'Hoarfrost', names: ['Icicle staff', 'Frostbrand', 'Floe trident', 'Ivory bow', 'Snow hood', 'Winter robe', 'Ice-grip boots', 'Tusk helm', 'Glacier plate', 'Sealskin greaves', 'Snowflake charm', 'Blue ice ring'],
    materials: [['frostfang', 'Frost fang', 'Never warms up'], ['down', 'Harpy down', 'So soft you forget who wore it'], ['ivory', 'Walrus ivory', 'It had two'], ['lichen', 'Snow lichen', 'A hundred years for this much', 'herb'], ['icecrystal', 'Ice crystal', 'Water that made up its mind', 'ore']],
    gift: ['dragonscale', 'White dragon scale', 'amulet', 'winter', 'Whoever hits you gets cold, and slow.']
  },
  arena: {
    set: 'Laurel', names: ['Staff of the First Flame', 'Gladius of the crowd', 'Trident of the Retiarii', 'Bow of the beast hunts', 'Champion’s hood', 'Triumph robe', 'Winged sandals', 'Crested helm', 'Bronze cuirass', 'Victor’s greaves', 'Laurel torc', 'Signet of the arena'],
    materials: [['brokenblade', 'Broken blade', 'Half a fight'], ['bronze', 'Bronze scale', 'Somebody polished this every morning'], ['redsilk', 'Red silk', 'It hides the stains, they say'], ['laurel', 'Laurel leaf', 'For the winner. Or for soup', 'herb'], ['marble', 'Marble chip', 'The nose of somebody important', 'ore']],
    gift: ['ninthsign', 'Sign of the Ninth', 'ring', 'ninth', 'All your skills are ready sooner.']
  }
}
const SUPPLIES: Supply[] = [
  { kind: 'supply', id: 'healthpotion', name: 'Health potion', price: 12, drink: 'health', about: 'Gives back two fifths of your health. Tastes of cherries and regret.' },
  { kind: 'supply', id: 'manapotion', name: 'Mana potion', price: 12, drink: 'mana', about: 'Gives back half of your mana. Turns your tongue blue.' },
  { kind: 'supply', id: 'meat', name: 'Dried meat', price: 10, food: 1, about: 'For your beast. Most of them like it.' },
  { kind: 'supply', id: 'honeycake', name: 'Honey cake', price: 60, food: 5, about: 'For your beast. All of them love it.' },
  { kind: 'supply', id: 'homestone', name: 'Homestone', price: 25, about: 'Takes you back to Hearthmere, once.' },
  { kind: 'supply', id: 'lure', name: 'Silver lure', price: 120, about: 'The next beast you meet here is the rare one.' },
  { kind: 'supply', id: 'whetstone', name: 'Lucky whetstone', price: 200, about: 'The next upgrade in the forge can’t fail.' },
  { kind: 'supply', id: 'laurels', name: 'Laurels', price: 0, about: 'The arena pays in leaves. The quartermaster there takes them.' }
]
const WEAPONS: ClassId[] = ['mage', 'gladiator', 'tidecaller', 'warden']
const KINDS: [key: string, slot: Slot, weight?: Weight, who?: ClassId][] = [
  ...WEAPONS.map((who): [string, Slot, undefined, ClassId] => [CLASS_WEAPON[who], 'weapon', undefined, who]),
  ['hood', 'head', 'cloth'], ['robe', 'body', 'cloth'], ['boots', 'feet', 'cloth'], ['helm', 'head', 'mail'], ['cuirass', 'body', 'mail'], ['greaves', 'feet', 'mail'], ['amulet', 'amulet'], ['ring', 'ring']
]
export const ITEMS: Item[] = [
  ...SUPPLIES,
  ...ZONES.flatMap(({ id: zone }): Item[] => {
    const shelf = SHELVES[zone]
    if (!shelf) return []
    const [id, name, slot, gift, about] = shelf.gift
    return [
      ...KINDS.map(([key, slot, weight, who], i): Gear => ({ kind: 'gear', id: `${zone}-${key}`, name: shelf.names[i]!, zone, slot, weight, class: who })),
      ...shelf.materials.map(([id, name, about, node]): Material => ({ kind: 'material', id, name, zone, about, node })),
      { kind: 'gear', id, name, zone, slot, gift, about }
    ]
  })
]
const byId = new Map(ITEMS.map(item => [item.id, item]))
export const itemOf = (id: string) => byId.get(id)
export const gearOf = (id: string) => {
  const item = byId.get(id)
  return item?.kind === 'gear' ? item : undefined
}
export const fits = (gear: Gear, who: ClassId) => gear.class ? gear.class === who : !gear.weight || gear.weight === CLASS_WEIGHT[who]
/** The order of a zone's pieces in its page of the Aurapedia, and in the painted sheets */
export const piecesOf = (zone: ZoneId) => ITEMS.filter(item => item.kind !== 'supply' && item.zone === zone) as (Gear | Material)[]
