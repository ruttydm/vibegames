import { between, choices, pick, shuffled, upTo, type Random } from './figures'
import type { Draft, Level } from './question'

/** HAND is to GLOVE as FOOT is to SOCK. */
export const PAIRS: [level: Level, a: string, b: string, c: string, right: string, wrong: string[], why: string][] = [
  [1, 'hand', 'glove', 'foot', 'sock', ['leg', 'toe', 'floor'], 'You put a hand in a glove and a foot in a sock.'],
  [1, 'bird', 'nest', 'bee', 'hive', ['honey', 'flower', 'sting'], 'That is where they live.'],
  [1, 'day', 'night', 'summer', 'winter', ['sun', 'spring', 'July'], 'They are opposites.'],
  [1, 'puppy', 'dog', 'kitten', 'cat', ['milk', 'mouse', 'lion'], 'The first one grows up to be the second.'],
  [1, 'eye', 'see', 'ear', 'hear', ['listen to music', 'head', 'sound'], 'That is what it does.'],
  [1, 'pen', 'write', 'scissors', 'cut', ['paper', 'sharp', 'sew'], 'That is what you do with it.'],
  [1, 'fish', 'water', 'bird', 'air', ['wing', 'egg', 'fly'], 'That is what it moves through.'],
  [1, 'car', 'road', 'train', 'rails', ['station', 'ticket', 'wagon'], 'That is what it drives on.'],
  [1, 'baker', 'bread', 'tailor', 'clothes', ['needle', 'shop', 'flour'], 'That is what they make.'],
  [1, 'hot', 'cold', 'loud', 'quiet', ['noise', 'big', 'music'], 'They are opposites.'],
  [1, 'cow', 'calf', 'sheep', 'lamb', ['wool', 'goat', 'ram'], 'The second one is the young of the first.'],
  [1, 'finger', 'hand', 'toe', 'foot', ['nail', 'shoe', 'knee'], 'The first is part of the second.'],
  [1, 'king', 'queen', 'uncle', 'aunt', ['cousin', 'nephew', 'father'], 'They are the man and the woman in the same place.'],
  [1, 'kitchen', 'cook', 'bed', 'sleep', ['pillow', 'room', 'night'], 'That is what you do there.'],
  [2, 'author', 'novel', 'composer', 'symphony', ['orchestra', 'piano', 'concert hall'], 'The first one creates the second.'],
  [2, 'thermometer', 'temperature', 'scales', 'weight', ['kitchen', 'heavy', 'kilo'], 'That is what it measures.'],
  [2, 'petal', 'flower', 'page', 'book', ['paper', 'read', 'library'], 'The first is part of the second.'],
  [2, 'whisper', 'shout', 'stroll', 'sprint', ['walk', 'park', 'slow'], 'They are the gentle and the strong way to do the same thing.'],
  [2, 'sculptor', 'chisel', 'painter', 'brush', ['canvas', 'colour', 'museum'], 'That is the tool they work with.'],
  [2, 'France', 'Paris', 'Japan', 'Tokyo', ['Seoul', 'Kyoto', 'Beijing'], 'That is the capital.'],
  [2, 'seed', 'tree', 'egg', 'bird', ['nest', 'shell', 'omelette'], 'The first grows into the second.'],
  [2, 'wolf', 'pack', 'bee', 'swarm', ['hive', 'honey', 'queen'], 'That is what you call a group of them.'],
  [2, 'hungry', 'eat', 'tired', 'rest', ['bed', 'work', 'yawn'], 'You do the second to end the first.'],
  [2, 'clock', 'time', 'compass', 'direction', ['needle', 'north', 'ship'], 'That is what it shows.'],
  [2, 'chapter', 'book', 'scene', 'play', ['actor', 'stage', 'curtain'], 'The first is part of the second.'],
  [2, 'oxygen', 'gas', 'iron', 'metal', ['rust', 'steel', 'heavy'], 'The second says what kind of thing the first is.'],
  [2, 'lawyer', 'court', 'surgeon', 'operating theatre', ['patient', 'scalpel', 'illness'], 'That is where they work.'],
  [2, 'drought', 'water', 'famine', 'food', ['hunger', 'harvest', 'desert'], 'The first is a great lack of the second.'],
  [2, 'five', 'pentagon', 'eight', 'octagon', ['hexagon', 'octopus', 'decagon'], 'That is the shape with that many sides.'],
  [2, 'cub', 'bear', 'tadpole', 'frog', ['pond', 'fish', 'newt'], 'The first grows up to be the second.'],
  [3, 'stamp', 'philatelist', 'coin', 'numismatist', ['economist', 'cashier', 'archivist'], 'That is the person who collects them.'],
  [3, 'ephemeral', 'lasting', 'scarce', 'plentiful', ['rare', 'empty', 'fleeting'], 'They are opposites.'],
  [3, 'ornithology', 'birds', 'entomology', 'insects', ['words', 'fish', 'rocks'], 'That is what the science is about.'],
  [3, 'frugal', 'stingy', 'confident', 'arrogant', ['shy', 'certain', 'brave'], 'The second is the first taken too far.'],
  [3, 'overture', 'opera', 'preface', 'book', ['epilogue', 'author', 'music'], 'The first comes before the second begins.'],
  [3, 'lunar', 'moon', 'solar', 'sun', ['star', 'energy', 'sky'], 'The first word is about the second.'],
  [3, 'catalyst', 'reaction', 'yeast', 'fermentation', ['bread', 'flour', 'bacteria'], 'The first gets the second going.'],
  [3, 'feline', 'cat', 'bovine', 'cow', ['bear', 'sheep', 'horse'], 'The first word means: like the second.'],
  [3, 'decade', 'century', 'millimetre', 'centimetre', ['metre', 'kilometre', 'inch'], 'Ten of the first make one of the second.'],
  [3, 'novice', 'expert', 'sapling', 'tree', ['leaf', 'forest', 'root'], 'With time, the first becomes the second.'],
  [3, 'hypothesis', 'experiment', 'recipe', 'tasting', ['ingredient', 'kitchen', 'chef'], 'You test the first with the second.'],
  [3, 'archipelago', 'islands', 'constellation', 'stars', ['telescopes', 'planets', 'nights'], 'The first is a group of the second.']
]

/** The first word doesn't belong with the rest. */
export const ODD: [level: Level, odd: string, rest: string[], why: string][] = [
  [1, 'tomato', ['carrot', 'potato', 'beetroot'], 'The others grow under the ground.'],
  [1, 'whale', ['shark', 'salmon', 'tuna'], 'A whale is a mammal. The others are fish.'],
  [1, 'spider', ['ant', 'bee', 'beetle'], 'A spider has eight legs. The others are insects, with six.'],
  [1, 'Moon', ['Mars', 'Venus', 'Saturn'], 'The Moon goes around the Earth. The others are planets.'],
  [1, 'penguin', ['eagle', 'swallow', 'owl'], 'A penguin can’t fly.'],
  [1, 'trumpet', ['violin', 'guitar', 'cello'], 'The others have strings.'],
  [1, 'bicycle', ['motorbike', 'car', 'lorry'], 'The others have an engine.'],
  [1, 'Africa', ['Brazil', 'Canada', 'Egypt'], 'Africa is a continent. The others are countries.'],
  [1, 'cheese', ['bread', 'pasta', 'biscuit'], 'The others are made from flour.'],
  [1, 'Tuesday', ['March', 'July', 'October'], 'Tuesday is a day. The others are months.'],
  [1, 'square', ['cube', 'sphere', 'pyramid'], 'A square is flat.'],
  [1, 'knee', ['elbow', 'wrist', 'shoulder'], 'The others are in your arm.'],
  [2, 'Sydney', ['Canberra', 'Ottawa', 'Wellington'], 'Sydney isn’t a capital.'],
  [2, 'bat', ['robin', 'sparrow', 'finch'], 'A bat is a mammal. The others are birds.'],
  [2, '27', ['23', '29', '31'], '27 is 3 × 9. The others are prime numbers.'],
  [2, 'bronze', ['gold', 'silver', 'copper'], 'Bronze is a mixture. The others are elements.'],
  [2, 'Hamlet', ['Oliver Twist', 'Moby-Dick', 'Dracula'], 'Hamlet is a play. The others are novels.'],
  [2, 'Nile', ['Como', 'Victoria', 'Titicaca'], 'The Nile is a river. The others are lakes.'],
  [2, 'chess', ['poker', 'bridge', 'rummy'], 'The others are card games.'],
  [2, 'tibia', ['biceps', 'triceps', 'hamstring'], 'The tibia is a bone. The others are muscles.'],
  [2, 'Picasso', ['Mozart', 'Verdi', 'Bach'], 'Picasso painted. The others wrote music.'],
  [2, 'haiku', ['waltz', 'tango', 'rumba'], 'A haiku is a poem. The others are dances.'],
  [2, 'cactus', ['oak', 'birch', 'maple'], 'The others are trees.'],
  [2, 'Norway', ['Hungary', 'Austria', 'Switzerland'], 'The others have no sea.'],
  [2, '50', ['16', '36', '64'], 'The others are squares: 4 × 4, 6 × 6 and 8 × 8.'],
  [2, 'level', ['table', 'window', 'garden'], 'You can read “level” backwards and it stays the same.'],
  [3, 'koala', ['polar bear', 'panda', 'grizzly'], 'A koala is not a bear but a marsupial.'],
  [3, 'Pluto', ['Titan', 'Europa', 'Ganymede'], 'The others are moons. Pluto goes around the Sun.'],
  [3, 'peanut', ['walnut', 'hazelnut', 'pecan'], 'A peanut is a bean that grows under the ground. The others grow on trees.'],
  [3, 'viola', ['oboe', 'clarinet', 'bassoon'], 'You play a viola with a bow. The others are woodwinds.'],
  [3, 'Brazil', ['Peru', 'Chile', 'Argentina'], 'In Brazil they speak Portuguese. In the others, Spanish.'],
  [3, 'rhythm', ['planet', 'candle', 'orange'], '“Rhythm” has no a, e, i, o or u.'],
  [3, 'graphite', ['ruby', 'emerald', 'sapphire'], 'Graphite is soft pencil lead. The others are gemstones.'],
  [3, 'Napoleon', ['Nero', 'Hadrian', 'Trajan'], 'The others were emperors of Rome.'],
  [3, '91', ['89', '97', '83'], '91 is 7 × 13. The others are prime numbers.'],
  [3, 'decade', ['pentagon', 'quintet', 'five'], 'The others are about five. A decade is ten.']
]

export const JUMBLES: Record<string, string[]> = {
  'An animal': ['CAMEL', 'RABBIT', 'GIRAFFE', 'DOLPHIN', 'PENGUIN', 'LEOPARD', 'HAMSTER', 'KANGAROO', 'SQUIRREL', 'CROCODILE', 'BUTTERFLY'],
  'A country': ['BRAZIL', 'NORWAY', 'MEXICO', 'CANADA', 'BELGIUM', 'GERMANY', 'IRELAND', 'PORTUGAL', 'THAILAND', 'AUSTRALIA', 'INDONESIA'],
  'A fruit': ['MANGO', 'BANANA', 'CHERRY', 'APRICOT', 'COCONUT', 'AVOCADO', 'PINEAPPLE', 'RASPBERRY', 'STRAWBERRY'],
  'A city': ['LONDON', 'MADRID', 'BERLIN', 'VIENNA', 'LISBON', 'TORONTO', 'CHICAGO', 'BRUSSELS', 'AMSTERDAM', 'BARCELONA'],
  'A job': ['DOCTOR', 'FARMER', 'TEACHER', 'PLUMBER', 'DENTIST', 'GARDENER', 'ARCHITECT', 'CARPENTER', 'ASTRONAUT'],
  'An instrument': ['PIANO', 'GUITAR', 'VIOLIN', 'TRUMPET', 'UKULELE', 'CLARINET', 'TROMBONE', 'ACCORDION', 'SAXOPHONE']
}

function pairs(random: Random, level: Level): Draft {
  const [, a, b, c, right, wrong, why] = pick(random, PAIRS.filter(([its]) => its === level))
  return { ask: `${cap(a)} is to ${b} as ${c} is to …`, ...choices(random, right, wrong, 4), why, key: a + c }
}
const cap = (text: string) => text[0]!.toUpperCase() + text.slice(1)

function odd(random: Random, level: Level): Draft {
  const [, out, rest, why] = pick(random, ODD.filter(([its]) => its === level))
  return { ask: 'Which one doesn’t belong?', ...choices(random, out, rest, 4), why, key: 'odd' + out }
}

function jumble(random: Random, level: Level): Draft {
  const fits = (word: string) => level === 1 ? word.length < 7 : level === 2 ? word.length === 7 || word.length === 8 : word.length > 8
  const kind = pick(random, Object.keys(JUMBLES)), word = pick(random, JUMBLES[kind]!.filter(fits))
  let text = word
  // Really mixed: the first two letters don't give it away.
  while (text.slice(0, 2) === word.slice(0, 2) || text === word) text = shuffled(random, word.split('')).join('')
  return {
    ask: 'Put the letters in order. What is it?', figure: { kind: 'word', text },
    ...choices(random, kind, shuffled(random, Object.keys(JUMBLES)), 6), why: `It says ${word}.`, key: word
  }
}

const A = 65, letter = (n: number) => String.fromCharCode(A + (n % 26 + 26) % 26)
const shift = (word: string, by: number) => word.split('').map(l => letter(l.charCodeAt(0) - A + by)).join('')
const CODED = ['CAT', 'DOG', 'SUN', 'HAT', 'BUS', 'FISH', 'MOON', 'TREE', 'BOAT', 'MILK', 'LAMP', 'DUCK', 'FROG', 'GOLD', 'SNOW', 'WIND']
function secret(random: Random, level: Level): Draft {
  const [from, word] = shuffled(random, CODED) as [string, string]
  const by = pick(random, level === 3 ? [1, 2, -1] : [1, -1]), flip = level === 3
  const back = (text: string) => text.split('').reverse().join('')
  const code = (text: string, n = by, turn = flip) => shift(turn ? back(text) : text, n)
  const right = code(word)
  const wrong = [code(word, -by), code(word, by, !flip), code(word, by * 2), code(word, by + 1), right.slice(0, -1) + shift(right.slice(-1), 1)].filter(text => text !== word)
  const steps = `${Math.abs(by)} ${Math.abs(by) === 1 ? 'place' : 'places'} ${by > 0 ? 'on' : 'back'} in the alphabet`
  return {
    ask: `In a secret code ${from} becomes ${code(from)}. What does ${word} become?`,
    ...choices(random, right, shuffled(random, wrong), 4), why: flip ? `Write the word backwards and move every letter ${steps}.` : `Every letter moves ${steps}.`
  }
}

function letters(random: Random, level: Level): Draft {
  const start = upTo(random, 5)
  const [spots, why]: [number[], string] = level === 1
    ? (by => [[0, 1, 2, 3, 4].map(i => start + by * i), `Skip ${by === 2 ? 'one letter' : 'two letters'} each time.`])(between(random, 2, 3))
    : [[0, 1, 2, 3, 4, 5].map(i => start + i * (i + 1) / 2), 'The steps grow: one letter on, then two, then three.']
  const right = spots.at(-1)!
  return {
    ask: 'Which letter comes next?', figure: { kind: 'series', terms: [...spots.slice(0, -1).map(letter), null] },
    ...choices(random, letter(right), shuffled(random, [1, -1, 2, -2, 3]).map(by => letter(right + by)), 6), why
  }
}

const TELL = ['It must be true', 'It can’t be true', 'We can’t know'] as const
/** Nonsense on purpose: what you know about the world doesn't help. */
const LOGIC: [level: Level, says: (a: string, b: string, c: string) => string, answer: 0 | 1 | 2, why: (a: string, b: string, c: string) => string][] = [
  [2, (a, b, c) => `All ${a}s are ${b}s. All ${b}s are ${c}s. So all ${a}s are ${c}s.`, 0, (a, b, c) => `Every ${a} is a ${b}, and every ${b} is a ${c}.`],
  [2, (a, b, c) => `All ${a}s are ${b}s. All ${b}s are ${c}s. So all ${c}s are ${a}s.`, 2, (a, _b, c) => `There may be ${c}s that aren’t ${a}s.`],
  [2, (a, b) => `All ${a}s are ${b}s. Pim is not a ${b}. So Pim is a ${a}.`, 1, (a, b) => `If Pim were a ${a}, Pim would be a ${b} too.`],
  [2, (a, b) => `All ${a}s are ${b}s. Pim is a ${b}. So Pim is a ${a}.`, 2, (a, b) => `Pim may be a ${b} without being a ${a}.`],
  [3, (a, b, c) => `No ${a} is a ${b}. All ${c}s are ${a}s. So no ${c} is a ${b}.`, 0, (a, b, c) => `Every ${c} is a ${a}, and those are never ${b}s.`],
  [3, (a, b, c) => `No ${a} is a ${b}. All ${c}s are ${a}s. So some ${c}s are ${b}s.`, 1, (a, b, c) => `Every ${c} is a ${a}, and those are never ${b}s.`],
  [3, (a, b, c) => `Some ${a}s are ${b}s. All ${b}s are ${c}s. So some ${a}s are ${c}s.`, 0, (a, b, c) => `The ${a}s that are ${b}s are ${c}s as well.`],
  [3, (a, b, c) => `Some ${a}s are ${b}s. Some ${b}s are ${c}s. So some ${a}s are ${c}s.`, 2, (a, b, c) => `The ${b}s that are ${c}s may be other ones than the ${b}s that are ${a}s.`]
]
const CREATURES = ['blip', 'zog', 'wump', 'flurb', 'snick', 'dorp', 'norble', 'quib', 'mirp', 'toove']
function logic(random: Random, level: Level): Draft {
  const [, says, answer, why] = pick(random, LOGIC.filter(([its]) => its === level))
  const [a, b, c] = shuffled(random, CREATURES) as [string, string, string]
  return { ask: says(a, b, c), options: [...TELL], answer, why: why(a, b, c) }
}

const PEOPLE = ['Ada', 'Ben', 'Cleo', 'Dan', 'Eva', 'Finn', 'Gus', 'Hana', 'Ivo', 'June']
const COMPARE = [['older', 'younger', 'oldest', 'youngest'], ['taller', 'shorter', 'tallest', 'shortest'], ['faster', 'slower', 'fastest', 'slowest']] as const
function order(random: Random, level: Level): Draft {
  const n = level + 2, line = shuffled(random, PEOPLE).slice(0, n), [more, less, most, least] = pick(random, COMPARE)
  const facts = shuffled(random, line.slice(1).map((low, i) => random() < 0.5 ? `${line[i]} is ${more} than ${low}.` : `${low} is ${less} than ${line[i]}.`))
  const [word, right] = pick(random, [[most, line[0]!], [least, line.at(-1)!], ...(level > 1 ? [[`second ${most}`, line[1]!]] : [])] as [string, string][])
  return { ask: `${facts.join(' ')} Who is the ${word}?`, ...choices(random, right, line.filter(name => name !== right), n), why: `From ${most} to ${least}: ${line.join(', ')}.` }
}

export function words(random: Random, level: Level): Draft {
  return pick(random, level === 1 ? [pairs, pairs, odd, odd, jumble, letters, order] : level === 2 ? [pairs, odd, jumble, secret, letters, logic, order] : [pairs, odd, jumble, secret, logic, logic, order])(random, level)
}
export { jumble, letters, LOGIC, order, secret }
