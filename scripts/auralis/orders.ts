#!/usr/bin/env bun
/**
 * What has to be painted for Auralis, as orders for an image model: `bun scripts/auralis/orders.ts [batch]`.
 *
 * Without a batch it lists them, with how many pictures are still missing. The paintings (PNG, about 2 MB each) live outside
 * the repository, in ~/.local/share/auralis-art; `pack.py` next to this file makes the small WebP files of public/games/auralis.
 */
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { BEASTS, beastsOf } from '../../app/games/auralis/content/beasts'
import { piecesOf, type ClassId } from '../../app/games/auralis/content/items'
import { SKILLS } from '../../app/games/auralis/content/skills'
import { ZONES, type ZoneId } from '../../app/games/auralis/content/zones'

export const OUT = homedir() + '/.local/share/auralis-art/'
interface Order { file: string; shape: 'portrait 2:3' | 'square' | 'landscape 3:2'; clear: boolean; refs: string[]; prompt: string }

const SKY = { steppe: 'dry golden afternoon light', beach: 'bright warm sunlight', boreal: 'cool morning light between tall pines', jungle: 'green light falling through the canopy', dark: 'moonlight and mist, dark but readable', desert: 'hot low sun', tundra: 'pale cold daylight', arena: 'late warm sun over pale stone', town: 'soft evening light, windows lit' }
/** New creatures, in words. The others were painted before. */
const LOOKS: Record<string, string> = {
  jackal: 'a lean steppe jackal with a scruffy sandy coat, dark saddle on its back, ears up, teeth showing in something like a grin',
  viper: 'a big coiled grass viper with a golden and olive diamond pattern, head raised ready to strike',
  vulture: 'a large ringneck vulture hovering with spread wings, bald pink head, white ruff, dusty brown feathers',
  boar: 'a massive dust-covered wild boar with curved tusks, bristly mane, head lowered, one hoof scraping',
  sunlion: 'a majestic lion whose mane glows like the last sunlight, golden and amber, standing tall and calm',
  thunderhorn: 'an enormous prehistoric bison bull with huge wide horns with pale cracks of lightning in them, storm-dark shaggy fur, steam from its nostrils',
  gull: 'a huge cheeky seagull in flight with spread wings, hooked yellow beak open, a stolen silver fish in its feet',
  turtle: 'a large old sea turtle with corals, barnacles and small shells grown on its back, standing on its flippers',
  sailor: 'a drowned sailor from long ago, pale blue-grey skin, torn captain’s coat hung with seaweed and barnacles, rusty cutlass, glowing pale eyes, eerie but not gory',
  hermit: 'a gigantic hermit crab that wears the broken wooden hull of a shipwreck as its shell, mast stump and torn sail on top, huge barnacled claws',
  bramble: 'a large russet fox overgrown with thorny brambles and blackberry leaves, sharp eyes, tail like a thorn bush',
  owl: 'a giant great horned owl hovering with wide silent wings, orange eyes, long ear tufts, grey-brown feathers',
  moose: 'an enormous bull moose with crown-like antlers hung with moss, dark brown coat, standing proud',
  troll: 'a big stocky forest troll overgrown with moss, small mushrooms and ferns, long arms, heavy brow, clever little eyes, wearing only bark and roots as a loincloth',
  lynx: 'a large silver-white lynx with black ear tufts and thick paws, creeping low, pale blue eyes',
  elderoak: 'a colossal walking ancient oak tree with the sad bearded face of an old king in its trunk, crown of branches with autumn leaves, arms of twisted roots, faint amber light in its cracks',
  mantis: 'a human-sized orchid mantis, white and pink like flower petals, raised scythe-like forelegs, elegant and dangerous',
  python: 'an enormous jade-green python, thick coils, patterned scales that shine like polished jade, head raised',
  jaguar: 'a powerful black jaguar with faint rosettes and emerald eyes, crouched low before a jump',
  serpent: 'a giant feathered serpent with turquoise, red and gold plumes, a crest of long feathers, body rising in an S shape, ancient gold ornaments around its neck',
  wisp: 'a will-o’-the-wisp: a floating pale blue-green flame with the faint shape of a small mischievous face inside, trailing sparks and mist',
  hound: 'a big skeletal spectral hound with patches of dark mist as fur, old broken chain around its neck, cold blue eyes',
  widow: 'a giant black spider with silver markings like lace on its body, long elegant legs, several shining eyes, threads of silk',
  rustknight: 'an empty suit of rusted medieval armour standing by itself, dark inside the helmet, moss on the shoulders, tattered dark blue cloak, leaning on a long notched sword',
  moth: 'a giant pale moon moth with long trailing wings of silver and soft green, feathery antennae, silver dust around it',
  ladylantern: 'a tall pale ghostly lady in a flowing torn grey-violet gown and veil, floating, holding up an old iron lantern with cold blue light, sorrowful beautiful face, modest dress',
  lizard: 'a large desert lizard with its huge orange and red neck frill wide open, mouth open, standing on strong legs',
  djinn: 'a dust djinn: muscular bearded upper body made of swirling sand and wind, ending in a small whirlwind, gold bracelets, turban, glowing amber eyes',
  tombguard: 'a tall tomb guardian with the head of a black jackal, ancient Egyptian style gold and blue armour and linen kilt, holding a long curved halberd',
  phoenix: 'a magnificent phoenix hovering with spread wings of red, orange and gold flame-like feathers, long tail, calm wise eye',
  walrus: 'a gigantic old walrus with very long cracked tusks, thick scarred skin, frost on its whiskers, rearing up',
  wight: 'a frost wight: a frozen mountain climber from long ago, grey-blue skin, ice in his beard, torn fur coat and old ropes, ice axe in hand, pale shining eyes, not gory',
  aurorafox: 'an arctic fox with several long tails that glow with the green and violet of the northern lights, white fur, graceful',
  hoarfrost: 'a mighty white dragon with ice-blue wing membranes, crown of icicle-like horns, frost on its scales, wings half open, cold breath',
  velith: 'an old proud archmage in magnificent scorched crimson and gold robes, long silver beard, crown of small flames floating above his head, burning staff in one hand, fire in the other, burning eyes, sad and terrible',
  kraken: 'a colossal kraken rising up, dark red-violet skin, huge golden eye, many massive tentacles with pale suckers curling around it',
  roc: 'a colossal storm eagle with dark slate-blue feathers, wings spread wide with lightning running through the feathers, sharp golden beak',
  bonecolossus: 'a colossus built from thousands of old bones and gravestones, towering, skull-like head with blue light in the eyes, iron fence pieces and roots holding it together',
  embertitan: 'a titan of black volcanic rock with glowing orange lava in its cracks, a burning crater for a crown, huge fists'
}
/** What the painted ones looked like before */
const OLD: Record<string, string> = {
  ostrich: 'mobs/steppe/ostrich', crab: 'mobs/beach/shore_crab', jellyfish: 'mobs/beach/luminescent_jellyfish', mermaid: 'mobs/beach/beach_mermaid', bear: 'mobs/boreal_forest/grizzly_bear',
  parrot: 'mobs/jungle/tropical_parrot', raptor: 'mobs/jungle/moss_raptor', gorilla: 'mobs/jungle/moss_fang_gorilla', golem: 'mobs/dark_forest/stone_golem', scorpion: 'mobs/dessert/scorpion', sandgolem: 'mobs/dessert/sand_golem', sandworm: 'mobs/dessert/sand_worm',
  frostwolf: 'mobs/tundra/frost_fang_wolf', harpy: 'mobs/tundra/snow_owl_harpy', icegolem: 'mobs/tundra/ice_golem', scissor: 'mobs/arena/scissor_gladiator', thraex: 'mobs/arena/thraex_gladiator', hoplomachus: 'mobs/arena/hoplomachus_gladiator',
  retiarius: 'mobs/arena/retiarius_gladiator', secutor: 'mobs/arena/secutor_gladiator', murmillo: 'mobs/arena/murmillo_gladiator'
}
/** How it strikes, where "in the middle of its attack" says too little */
const STRIKES: Record<string, string> = {
  ostrich: 'kicking forward with one leg', jackal: 'leaping forward, jaws open', viper: 'striking forward, fangs out', vulture: 'diving forward, claws first', boar: 'charging at full speed, head down', sunlion: 'leaping with claws out', thunderhorn: 'charging, horns down, lightning around the horns',
  crab: 'snapping forward with one huge claw', jellyfish: 'throwing its tentacles forward', gull: 'diving forward, beak open', turtle: 'snapping forward with its beak, front flipper raised', sailor: 'swinging the cutlass', mermaid: 'singing with one hand stretched out and a ribbon of glowing water around it, same modest shell top', hermit: 'smashing down a claw',
  golem: 'bringing down both stone fists', sandworm: 'lunging forward with its mouth wide open', harpy: 'screaming with wings spread and claws forward', djinn: 'hurling a whirlwind with both arms', ladylantern: 'thrusting the lantern forward, cold light bursting from it', velith: 'hurling a wave of fire from his outstretched hand',
  wisp: 'flaring up and shooting forward as a streak of cold flame', owl: 'diving with talons out', moth: 'beating its wings forward in a cloud of silver dust', phoenix: 'diving with wings of fire', hoarfrost: 'breathing a blast of frost forward', kraken: 'striking forward with two tentacles', roc: 'diving with talons out and lightning',
  scissor: 'slashing with the blade on his arm', thraex: 'cutting over the shield with his curved sword', hoplomachus: 'thrusting his spear forward', retiarius: 'thrusting his trident, net in the other hand', secutor: 'rushing forward behind his shield with a stab', murmillo: ''
}
const STYLE = 'Style: classic oil painting with visible soft brushwork, warm muted palette, realistic proportions, soft light from the upper left, exactly like the reference pictures. Not glossy digital concept art, not cartoon, not photorealistic. No text, letters, numbers, logo, watermark, border or frame.'
const CUT = 'Truly transparent background, full body in the picture with a margin on all sides, nothing cut off. No ground, no shadow, no scenery.'
const old = homedir() + '/Projects/auralis/frontend/public/'
const basis = (id: string) => OLD[id] ? old + OLD[id] + '.png' : OUT + `beasts/${id}.png`
const TONE = [old + 'mobs/arena/murmillo_gladiator.png', old + 'mobs/beach/shore_crab.png']

function beast(id: string): Order[] {
  const { name } = BEASTS.find(beast => beast.id === id)!, way = `the viewer's left`, same = `The SAME creature as in the first reference picture (${name}): same colours, markings, build, clothes and equipment, same scale and light, still facing ${way}.`
  return [
    ...OLD[id] ? [] : [{ file: `beasts/${id}.png`, shape: 'square' as const, clear: true, refs: TONE, prompt: `${name}: ${LOOKS[id]}. Alert, ready to fight, seen from the front and slightly from the side, facing ${way}. ${CUT} ${STYLE}` }],
    { file: `beasts/${id}-hit.png`, shape: 'square', clear: true, refs: [basis(id)], prompt: `${same} Now in the middle of its attack towards ${way}: ${STRIKES[id] ?? 'striking forward at full stretch'}. Strong clear silhouette. ${CUT} ${STYLE}` },
    { file: `beasts/${id}-hurt.png`, shape: 'square', clear: true, refs: [basis(id)], prompt: `${same} Now hit hard and thrown back, away from ${way}: recoiling, off balance, head turned away. No wounds, no blood. ${CUT} ${STYLE}` }
  ]
}

const MAPS: Record<ZoneId, string> = {
  town: 'a small village called Hearthmere in green hills around a pond. In the middle a village square with a stone well. Around it: a round old stone tower with a library (upper left), a smithy with a smoking chimney and an anvil outside (left), a colourful merchant’s cart with a striped awning (right), an inn with a big sign without letters (lower right), a long wooden hall with banners (lower left), and a small hill with a circle of nine standing stones, one of them glowing faintly (top centre). Dirt roads leave at the bottom, the left edge, the right edge and the top',
  steppe: 'an endless golden grassland. At the bottom a herders’ camp with two round felt tents, a fire and a fence. Then along one winding dirt path: a lone acacia tree, a waterhole with trampled mud, tall grass with a hollow, a rocky outcrop with a big nest, an old cart without wheels, a ring of low standing stones (right side), and at the top a wide trampled circle of bare earth with giant bleached horns standing around it',
  beach: '',
  boreal: 'a northern pine forest seen between the trees. At the bottom a log cabin with a woodpile and smoke. Then along one winding path: a stream with a wooden bridge, a berry thicket, a beaver pond, a tall dead tree with a big nest, a cave in a rocky slope (left), a mushroom glade (right), a clearing with cut tree stumps, and at the top a great round clearing with one colossal ancient oak',
  jungle: 'a deep green jungle. At the bottom a river landing with a canoe and a bamboo hut. Then along one winding path: a glade with huge flowers, a waterfall with a pool (left), a rope bridge over a gorge, a fallen giant tree, an overgrown giant stone head (right), a bamboo grove, ruined steps, and at the top a stepped stone temple with open square in front',
  dark: 'a dark old forest at night with moonlight and mist, clearly readable. At the bottom a crooked gatehouse with one warm lit lantern. Then along one winding pale path: an old graveyard (right), a swamp with small lights (left), a grove hung with giant spider webs, a broken bridge with a way around, a ruined chapel, a circle of mossy stone guardians (left), and at the top a black still lake with a jetty and a lantern post',
  desert: 'a wide dune desert. At the bottom an oasis camp with striped tents, palms and camels. Then along one winding trail: the ribs of a giant skeleton, a red rock arch, a half-buried giant statue (right), steps down into a tomb (left), a crater of green glass, a broken caravan, and at the top an enormous funnel-shaped pit in the sand',
  tundra: 'a frozen northern land. At the bottom a camp with fur tents, a sled and a fire. Then along one winding track in the snow: a frozen river with an ice bridge, stone cairns, a steaming hot spring (left), a wooden ship caught in the ice (right), a field of tall ice needles, a cliff with nests, and at the top a huge ice cave under a glacier with warm golden light deep inside',
  arena: 'an ancient Roman-like city of games. At the bottom a city gate with market stalls. Then along one winding paved street: a training yard with wooden posts, a small garden with statues, baths with a round pool (left), cages and a yard for beasts (right), a colonnade, a wide stair, and at the top a colossal round amphitheatre with flags and an open dark gate'
}
const FIELDS: Record<Exclude<ZoneId, 'town'>, [open: string, lair: string, ref: string]> = {
  steppe: ['rolling golden grass under a huge evening sky, one acacia tree far left, distant blue hills', 'a wide circle of bare trampled earth with giant bleached horns standing in the ground around it, dark storm clouds with one shaft of light', 'steppe/golden_steppe'],
  beach: ['', 'the inside of a great sea cave seen towards its opening, turquoise light from outside, wet sand floor, wreckage of ships along the walls', 'beach/sunlit_beach'],
  boreal: ['a clearing between tall pines with mossy ground and ferns, a stream far back, cool morning mist', 'a great round clearing with huge old roots across the ground, golden leaves falling, ancient trees all around like pillars', 'boreal_forest/boreal_forest_clearing'],
  jungle: ['a jungle path widening into a glade, giant leaves and lianas at the sides, light beams, damp earth ground', 'the stone square in front of an overgrown stepped temple, two fire bowls, steps going up in the back, warm light', 'jungle/emerald_jungle_path'],
  dark: ['a crooked moonlit forest path with mist, bare twisted trees, a few gravestones far back', 'the shore of a still black lake at night, a full moon and its reflection, a wooden jetty, mist, pale dead reeds', 'dark_forest/cursed_forest'],
  desert: ['a valley between high orange dunes with wind ripples in the sand, hazy sun, far ruins', 'the bottom of an enormous funnel of sand with half-swallowed columns and a broken caravan, dust in the air, hard light from above', 'dessert/dune_dessert'],
  tundra: ['a wide snow plain with distant white mountains, blowing snow, pale sun, patches of ice on the ground', 'the inside of a vast blue ice cave with a smooth ice floor and a strange warm golden glow deep behind, icicles', 'tundra/open_tundra'],
  arena: ['the sand floor of a great Roman amphitheatre, arches and crowd in the distance, red banners, dust', 'the same amphitheatre at night, the upper arches burning, embers in the air, black smoke, glowing orange light on the sand', 'arena/sunlit_sand']
}
const FOLK: [id: string, look: string, batch: string][] = [
  ['thorne', 'Elder Thorne, a very old mage with a long silver beard, deep blue eyes, worn midnight-blue robe, faded blue rune tattoos on his neck and hands, kind and tired', 'town'],
  ['zara', 'Mystic Zara, a cheerful travelling spell merchant of about fifty, many rings and scarves in purple and saffron, one raised eyebrow, a small glowing bottle in her hand', 'town'],
  ['brunna', 'Brunna, a broad strong village smith woman of about forty, short red-brown hair, soot on her cheek, leather apron over a linen shirt, hammer on her shoulder, half a smile', 'town'],
  ['odo', 'Odo, a round friendly innkeeper of about sixty, bald with a big grey moustache, rolled-up sleeves, a towel on his shoulder', 'town'],
  ['tamsin', 'Tamsin, a teenage herder girl of the steppe with a braid, sunburnt nose, straw hat on her back, wool cloak, holding a shepherd’s crook, brave look', 'steppe'],
  ['pell', 'Old Pell, a weathered fisherman of about seventy, white stubble, yellow oilskin hat, pipe without smoke, squinting against the sun', 'beach'],
  ['sylvan', 'Sylvan Oakenheart, a calm forest keeper, long dark hair with leaves, green cloak with an oak leaf brooch, half elf, gentle serious eyes', 'boreal'],
  ['isolde', 'Isolde Fenn, an explorer of about forty, round glasses, sweat and mud on her face, wide hat, leather satchel full of papers, a pencil behind her ear, delighted', 'jungle'],
  ['mott', 'Mott, a thin old gravedigger with a top hat with a candle on it, long grey coat, a spade over his shoulder, polite sad smile', 'dark'],
  ['qadira', 'Qadira, a proud caravan leader of about fifty, indigo headscarf, gold earrings, sun-lined face, curved dagger in her sash, amused eyes', 'desert'],
  ['lyralei', 'Lyralei the Frostbound, a sorceress of ice with white hair, pale blue skin with frost flowers, high-necked silver fur robe, eyes like a winter sky, seen as if half made of ice', 'tundra'],
  ['cassia', 'Cassia, mistress of the games, about forty-five, Roman-like purple and gold dress with a cloak, grey streak in piled-up black hair, calculating smile', 'arena']
]
const CLASSES: Record<ClassId, { m: string; f: string; arm: string; cast: string }> = {
  mage: { m: '', f: 'a fire mage woman of about thirty with a copper-red braid, dark red hooded robe with a worn hem and gold trim', arm: 'a gnarled wooden staff with a glowing ember at its tip in the right hand and a small flame in the open left hand', cast: 'hurling fire: left arm thrust forward with a burst of flame leaving the hand, staff swung back' },
  gladiator: { m: 'a gladiator man of about thirty with short black curly hair, bronze shoulder guard, brown leather harness and straps, ochre tunic', f: 'a gladiator woman of about thirty with dark braided hair, bronze shoulder guard, full brown leather cuirass, ochre tunic', arm: 'a short sword in the right hand and a round bronze shield with a sun on it on the left arm', cast: 'lunging forward with a powerful sword stroke, shield pulled in' },
  tidecaller: { m: 'a tidecaller man of about forty with a dark beard and a topknot, sea-green and white layered robe with a shell belt', f: 'a tidecaller woman of about thirty with long black hair with pearls in it, sea-green and white layered robe with a shell belt', arm: 'a silver trident in the right hand and a ribbon of floating water around the left hand', cast: 'calling a wave: both arms thrust forward, a curl of water leaping from the trident' },
  warden: { m: 'a beastwarden man of about fifty with a grey-brown beard, forest-green cloak with the hood down, fur collar, leather armour', f: 'a beastwarden woman of about twenty-five with a blond braid, forest-green cloak with the hood down, fur collar, leather armour', arm: 'a longbow in the left hand and a quiver on the back', cast: 'shooting: bow drawn and the arrow just leaving, cloak moving' }
}

const batches: Record<string, () => Order[]> = {
  ...Object.fromEntries(ZONES.filter(zone => zone.id !== 'town').map(({ id, name }) => [id, () => {
    const [open, lair, ref] = FIELDS[id as 'steppe'], world = [old + `scenery/${ref}.png`]
    const pieces = piecesOf(id).map(({ name, id }) => `${name} (${id.replace(/^\w+-/, '')})`), face = FOLK.find(one => one[2] === id)!
    const sheet = (n: number, names: string[]): Order => ({ file: `items/${id}-${n}.png`, shape: 'square', clear: false, refs: [OUT + 'items/beach-0.png'], prompt: `Nine separate fantasy items from the "${name}" (${SKY[id]}), matching each other in materials and colours, in an even 3 by 3 grid on a plain very dark brown background, each centred in its own cell with clear space around it, nothing touching. Row 1: ${names.slice(0, 3).join('; ')}. Row 2: ${names.slice(3, 6).join('; ')}. Row 3: ${names.slice(6, 9).join('; ')}. Clothes and armour lie empty, without a person. ${STYLE}` })
    return [
      ...beastsOf(id).flatMap(({ id }) => beast(id)),
      ...MAPS[id] ? [{ file: `maps/${id}.png`, shape: 'portrait 2:3' as const, clear: false, refs: [OUT + 'maps/beach.png'], prompt: `A painted bird's-eye map to walk around on, seen from high above at a slight tilt, same height, scale and technique as the reference picture: ${MAPS[id]}. ${SKY[id]}. The path is clearly visible all the way and there is open ground at every place. No people, no animals except where named, no labels, no compass. ${STYLE}` }] : [],
      ...open ? [{ file: `fields/${id}.png`, shape: 'portrait 2:3' as const, clear: false, refs: world, prompt: `The place of the reference picture, painted for a tall phone screen: ${open}. ${SKY[id]}. Sky or far distance in the top third, and a wide calm empty stretch of ground in the lower 40 percent where figures can stand. No people, no creatures. ${STYLE}` }] : [],
      { file: `fields/${id}-lair.png`, shape: 'portrait 2:3', clear: false, refs: world, prompt: `${lair}. Painted for a tall phone screen in the style of the reference picture, with a wide calm empty stretch of ground in the lower 40 percent where figures can stand. No people, no creatures. ${STYLE}` },
      sheet(1, pieces.slice(0, 9)), sheet(2, pieces.slice(9, 18)),
      { file: `folk/${face[0]}.png`, shape: 'square', clear: false, refs: [old + 'profile/fire_mage.png'], prompt: `Portrait, head and shoulders, of ${face[1]}. Looking at the viewer. Plain dark warm background like the reference picture. ${STYLE}` }
    ]
  }])),
  town: () => [
    { file: 'maps/town.png', shape: 'portrait 2:3', clear: false, refs: [OUT + 'maps/beach.png'], prompt: `A painted bird's-eye map to walk around on, seen from high above at a slight tilt, same height, scale and technique as the reference picture: ${MAPS.town}. ${SKY.town}. Paths connect everything and there is open ground at every place. No people, no labels, no compass. ${STYLE}` },
    ...FOLK.filter(one => one[2] === 'town').map(([id, look]): Order => ({ file: `folk/${id}.png`, shape: 'square', clear: false, refs: [old + 'profile/fire_mage.png'], prompt: `Portrait, head and shoulders, of ${look}. Looking at the viewer. Plain dark warm background like the reference picture. ${STYLE}` })),
    { file: 'items/supplies.png', shape: 'square', clear: false, refs: [OUT + 'items/beach-0.png'], prompt: `Nine separate items in an even 3 by 3 grid on a plain very dark brown background, each centred in its own cell with clear space around it, nothing touching. Row 1: round glass bottle with red potion; round glass bottle with blue potion; strips of dried meat tied with string. Row 2: golden honey cake on a leaf; smooth grey stone with one softly glowing rune-like spiral; silver fishing-lure-like charm with a bell. Row 3: small worn whetstone with a four-leaf clover carved in; green laurel wreath; small heap of gold coins. ${STYLE}` },
    ...(Object.entries(SKILLS) as [ClassId, { name: string; look: string }[]][]).map(([who, skills]): Order => ({ file: `skills/${who}.png`, shape: 'square', clear: false, refs: [old + 'spells/fire/fireball.png', old + 'spells/fire/phoenix_burst.png'], prompt: `Nine separate small paintings of ${{ mage: 'fire magic', gladiator: 'gladiator fighting moves, in bronze, ochre and red', tidecaller: 'water magic, in sea green, blue and silver', warden: 'hunting and beast magic, in forest green, amber and brown' }[who]} in an even 3 by 3 grid, black background, each glowing and centred in its own cell with black space around it, simple and readable when very small, nothing touching. Row 1: ${skills.slice(0, 3).map(one => one.look).join('; ')}. Row 2: ${skills.slice(3, 6).map(one => one.look).join('; ')}. Row 3: ${skills.slice(6, 9).map(one => one.look).join('; ')}. ${STYLE}` })),
    { file: 'title-wide.png', shape: 'landscape 3:2', clear: false, refs: [old + 'profile/fire_mage.png', OUT + 'maps/beach.png'], prompt: `Key art of a fantasy world: four travellers seen from behind on a grassy cliff at the lower left, small: a fire mage in a dark red hooded robe with a staff, a gladiator with a round bronze shield, a woman in a sea-green robe with a trident, a beastwarden with a green cloak and a wolf. Before them a vast view of very different lands: a sunlit coast, dark pine forest, jungle with a temple, orange dunes, white mountains, and far away a glowing round amphitheatre. Huge evening sky, calm, wide. Keep the upper half calm. ${STYLE}` },
    { file: 'title-tall.png', shape: 'portrait 2:3', clear: false, refs: [OUT + 'title-wide.png'], prompt: `The same scene as the reference picture for a tall phone screen: the four travellers from behind on the cliff at the bottom, the lands before them in the middle, a huge calm evening sky in the upper half. ${STYLE}` }
  ],
  heroes: () => (Object.entries(CLASSES) as [ClassId, typeof CLASSES.mage][]).flatMap(([who, { m, f, arm, cast }]) => (['m', 'f'] as const).flatMap((look): Order[] => {
    const words = { m, f }[look], first = who === 'mage' && look === 'm', stand = OUT + `heroes/${who}-${look}.png`
    return [
      ...first ? [] : [{ file: `heroes/${who}-${look}.png`, shape: 'portrait 2:3' as const, clear: true, refs: [OUT + 'heroes/mage-m.png'], prompt: `${words}, full body, seen from behind and slightly from the left, looking into the distance towards the upper right, same pose, scale and technique as the reference picture but a different person, with ${arm}. ${CUT} ${STYLE}` },
        { file: `heroes/${who}-${look}-face.png`, shape: 'square' as const, clear: false, refs: [old + 'profile/fire_mage.png', stand], prompt: `Portrait, head and shoulders, of the person of the second reference picture (${words}), now seen from the front, looking at the viewer, determined. Plain dark background and technique of the first reference picture. ${STYLE}` }],
      { file: `heroes/${who}-${look}-hit.png`, shape: 'portrait 2:3', clear: true, refs: [stand], prompt: `The SAME person as in the reference picture, same clothes and equipment, same scale and light, still seen from behind and slightly from the left, now ${cast}, towards the upper right. ${CUT} ${STYLE}` },
      { file: `heroes/${who}-${look}-hurt.png`, shape: 'portrait 2:3', clear: true, refs: [stand], prompt: `The SAME person as in the reference picture, same clothes and equipment, same scale and light, still seen from behind and slightly from the left, now hit and staggering backwards towards the lower left, one arm up for cover. No blood. ${CUT} ${STYLE}` }
    ]
  })),
  /** The same places for a laptop: a tall painting would only show its middle there. */
  wide: () => Object.entries(FIELDS).flatMap(([id, [, , ref]]): Order[] => ['', '-lair'].map(part => ({ file: `fields/${id}${part}-wide.png`, shape: 'landscape 3:2', clear: false, refs: [OUT + `fields/${id}${part}.png`, old + `scenery/${ref}.png`], prompt: `The very same place as the first reference picture, same light, colours and technique, now painted as a wide landscape picture: more of it to the left and the right. The horizon or back wall is a little above the middle, and the whole lower 45 percent is calm empty ground where figures can stand, clearly lit. No people, no creatures. ${STYLE}` }))),
  bosses: () => BEASTS.filter(one => one.rank === 'world').flatMap(({ id }) => beast(id))
}

if (import.meta.main) {
  const [name] = process.argv.slice(2)
  if (!name) {
    let all = 0, have = 0
    for (const [name, orders] of Object.entries(batches)) {
      const list = orders(), done = list.filter(({ file }) => existsSync(OUT + file)).length
      all += list.length
      have += done
      console.log(`${name.padEnd(10)} ${done}/${list.length}`)
    }
    console.log(`${'all'.padEnd(10)} ${have}/${all}`)
  } else {
    const list = batches[name]?.().filter(({ file }) => !existsSync(OUT + file))
    if (!list) throw new Error('no such batch: ' + name)
    console.log(JSON.stringify(list, null, 1))
  }
}
