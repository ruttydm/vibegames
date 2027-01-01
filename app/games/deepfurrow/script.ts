import type { Mood } from '../spud/potato'
import { CLIPS } from './voices'

/** The story. Everything on the TV is read from 3 metres: at most 8 words at once, 5 a line. Jokes live here, never in an instruction. */
export type Voice = 'narrator' | 'marrow' | 'bramble' | 'thresher' | 'both'
/** How somebody says it: one sentence, no capitals to shout with, and numbers as words */
export const aloud = (line: string) => {
  const text = line.replace(/\s+/g, ' ').replace('#9', 'number nine')
  return text === text.toUpperCase() ? text.toLowerCase().replace(/(^|[.!?] )([a-z])/g, (_, before, letter) => before + letter.toUpperCase()) : text
}
export const clipOf = (who: Voice, line: string) => CLIPS[`${who}: ${aloud(line)}`]
/** Seconds of silence after a line */
const BREATH = .7
export interface Shot { who: Voice; line: string; mood: Mood; /** Seconds: at least until they are done talking */ time: number }
const shot = (who: Voice, line: string, mood: Mood = 'brave', time = 3.4): Shot => ({ who, line, mood, time: Math.max(time, (clipOf(who, line)?.[1] ?? 0) + BREATH) })

export type SceneId = 'prologue' | 'act1' | 'act2' | 'act3' | 'act4' | 'act5' | 'sunk1' | 'sunk2' | 'collapse' | 'epilogue'
export const SCENES: Record<SceneId, Shot[]> = {
  prologue: [
    shot('narrator', 'One hill.', 'happy', 3.6),
    shot('narrator', 'Two stubborn clans underground.', 'angry'),
    shot('narrator', 'Above, they fight for rain.', 'brave'),
    shot('narrator', 'Below, they hide their paths.', 'smug'),
    shot('narrator', 'At dusk,\nthe iron beast wakes.', 'scared', 4.4),
    shot('marrow', 'By right of root,\nthis hill is ours.', 'smug', 3.8),
    shot('bramble', 'A fat worm went left.\nYou will lose.', 'happy', 3.8)
  ],
  act1: [
    shot('narrator', 'At last, the first rain.', 'happy'),
    shot('marrow', 'Golden-Eyes drank our soil\ndry all summer.', 'angry', 3.6),
    shot('bramble', 'Your shiny boots packed\nthe dirt shut!', 'angry', 3.6),
    shot('marrow', 'Form ranks!\nWe march for the puddle.', 'brave'),
    shot('bramble', 'Two worms crossed.\nThat puddle is ours.', 'smug')
  ],
  act2: [
    shot('narrator', 'The wind turns sharp.\nEarly frost is near.', 'scared', 3.6),
    shot('narrator', 'Warm compost steams\non the old slope.', 'happy'),
    shot('bramble', 'Black gold!\nFetch it before Marrow sees.', 'happy'),
    shot('marrow', 'Not bad, scout.\nStill, the feast is mine.', 'smug', 3.6),
    shot('bramble', 'Careful, General.\nOld iron wakes at night.', 'scared', 3.8)
  ],
  act3: [
    shot('narrator', 'Dusk falls.\nThe barn doors swing wide.', 'scared', 3.8),
    shot('thresher', 'Row one to forty.\nMind your toes!', 'happy', 4),
    shot('narrator', 'Its rumble shakes loose\nhungry beetles.', 'shock'),
    shot('bramble', 'Every worm just fled.\nGuard the trench!', 'scared'),
    shot('marrow', 'Hold the water together.\nWe settle scores tomorrow.', 'brave', 3.8),
    shot('both', 'When the lights sweep,\nget under!', 'scared')
  ],
  act4: [
    shot('narrator', 'Deep below,\none giant taproot stretches.', 'shock', 3.8),
    shot('bramble', 'Wait.\nYour dirt runs into mine.', 'shock'),
    shot('marrow', 'Then we fight it\nfrom underneath.', 'brave'),
    shot('marrow', 'Hold the most knots,\nand you lead.', 'smug'),
    shot('bramble', 'Deal, General.\nThe loser digs the flanks.', 'happy')
  ],
  act5: [
    shot('narrator', 'Row thirty-eight.\nTwo more to go.', 'scared', 3.8),
    shot('thresher', 'Almost tea time.\nKeep limbs inside, please.', 'happy', 4),
    shot('bramble', 'Knock down the wall.\nOne tunnel now.', 'brave'),
    shot('marrow', 'My ranks are yours.\nHollow its footing!', 'brave'),
    shot('both', 'For the whole hill!', 'angry', 3)
  ],
  sunk1: [
    shot('thresher', 'Whoops! Soft patch.\nTrying the right side.', 'shock', 4),
    shot('marrow', 'Over to you, scout!\nWe are right behind.', 'brave')
  ],
  sunk2: [
    shot('thresher', 'Nearly finished!\nThis rock will hold me.', 'angry', 4),
    shot('bramble', 'One rock left.\nPush it with me.', 'brave')
  ],
  collapse: [
    shot('both', 'Now!', 'angry', 3.6),
    shot('thresher', 'Row forty... all... done...', 'sleepy', 6),
    shot('narrator', 'Quiet falls over the hill.', 'sleepy', 4.4)
  ],
  epilogue: [
    shot('narrator', 'Deep winter covers\nthe hill in snow.', 'sleepy', 4.4),
    shot('narrator', 'Below, the iron engine\nstays warm.', 'happy', 4),
    shot('narrator', 'Both clans huddle\nround its heat.', 'happy', 4),
    shot('bramble', 'Wait.\nLook down the old tunnel.', 'shock', 3.6),
    shot('narrator', 'Two winding roots\nmeet at one skin.', 'shock', 4.4),
    shot('marrow', 'Twenty seasons of war.\nFrom one dropped spud.', 'sad', 4.6),
    shot('bramble', 'Well.\nAt least the earthworms knew.', 'happy', 4),
    shot('marrow', 'Same root, eh? Fine.\nYou get Tuesday sun.', 'happy', 5.4)
  ]
}

type Talk = [who: 'marrow' | 'bramble', line: string, mood: Mood]
export const BETWEEN: Record<'act1' | 'act2', Record<'red' | 'gold' | 'even', Talk[]>> = {
  act1: {
    red: [['marrow', 'A textbook conquest!\nThe puddle is ours.', 'smug'], ['bramble', 'Enjoy your mud bath.\nWorms say rain turns.', 'smug']],
    gold: [['bramble', 'Golden-Eyes drink first.\nCheck your map, General.', 'smug'], ['marrow', 'A minor setback.\nWe dig deeper next!', 'angry']],
    even: [['marrow', 'One puddle each.\nThis hill decides now.', 'brave'], ['bramble', 'Dead even.\nMy cloak is soaked already.', 'happy']]
  },
  act2: {
    red: [['marrow', 'Fine rich compost.\nFit for my legion.', 'smug'], ['bramble', 'You stole our heap\nright off the stump!', 'angry']],
    gold: [['bramble', 'Our roots eat well\ntonight, General.', 'happy'], ['marrow', 'Thieves in petals!\nGuard your tunnels next.', 'angry']],
    even: [['bramble', 'Half a feast each.\nNext heap settles it.', 'smug'], ['marrow', 'Agreed, scout.\nMay the sharpest spade win.', 'brave']]
  }
}

export const TITLES = ['Rows and roots', 'First rain', 'Black gold', 'The truce', 'The taproot', 'Thresher #9']
/** What to do: on the TV, and in one sentence on the laptop */
export const OBJECTIVES = {
  act1: ['Hold the\nhilltop puddle', 'Send troops to the puddle. Have more troops there to fill your meter.'],
  act2: ['Grab three\ncompost heaps', 'Have more troops than the enemy where the compost steams.'],
  act3: ['Defend the trench.\nHide from headlights.', 'Fight the beetles together. Be underground when the headlights come.'],
  act4: ['Tap the most knots', 'Dig to the glowing knots on the deep root. Hold more than they do.'],
  join: ['Dig to each other', 'Dig to the edge of your screen. The other laptop is on the other side.'],
  under: ['Dig out the soil\nunder Thresher #9', 'Dig away all the soil in the marked block. Press Space to smash boulders.'],
  jam: ['Jam the grille\nto drop it', 'Hollow ground. One of you: press W, run to the open grille, then press Space.'],
  boulder: ['Push the boulder\ntogether', 'Go to the big boulder. Press Space at the same time.']
} satisfies Record<string, [string, string]>

export const SHOUTS = {
  sprout: ['LEAVES BREAKING SOIL!', 'FRESH SPROUT!', 'SOMETHING SPROUTED!'],
  burst: ['OUT THEY COME!', 'TROOPS UP!', 'SPUDS ON TOP!'],
  ambush: ['SURPRISE BURST!', 'RIGHT BEHIND THEM!', 'DIRT AMBUSH!'],
  stomp: ['SQUASHED FLAT!', 'SPROUT CRUSHED!'],
  fooled: ['FAKE SPROUT!', 'EMPTY LEAF!', 'NOTHING UNDER THERE!'],
  flood: ['FLOOD THE ROOTS!', 'WATER SHOOTS UP!', 'ROOTS FLOODED!'],
  heroUp: ['HERO ABOVE!', 'WATCH THE SLAM!'],
  green: ['TOO MUCH SUN!', 'SUN DIZZY!'],
  headlights: ['HEADLIGHTS, DIG DOWN!', 'LIGHTS COMING! HIDE!'],
  clear: ['LIGHTS PASSED!', 'ALL CLEAR!'],
  beetles: ['BEETLES COMING!', 'GUARD THE TRENCH!'],
  compost: ['COMPOST STEAMING!', 'FRESH BLACK GOLD!'],
  grabbed: ['THAT HEAP IS TAKEN!', 'COMPOST STOLEN!'],
  knot: ['ROOT TAPPED!', 'ROOT CLAIMED!'],
  lead: ['LEAD TAKEN!', 'TABLES TURNED!'],
  tenLeft: ['TEN SECONDS LEFT!'],
  honk: ['HONK! SPIKES DOWN!', 'WATCH THE SPIKES!'],
  radiator: ['RADIATOR OPEN! HIT IT!', 'SLAM THE GRILLE!'],
  stalled: ['ENGINE STALLED!', 'IT IS CHOKING!'],
  joined: ['ONE TUNNEL NOW!'],
  crossing: ['BORDER CROSSED!', 'INTO ALLIED SOIL!'],
  boulder: ['BOTH PUSH NOW!'],
  cracked: ['ONCE MORE!', 'TOGETHER!'],
  sinking: ['GROUND GIVING WAY!', 'IT IS SINKING!'],
  refill: ['IT STAMPED IT SHUT!'],
  swayed: ['TALKED OVER!', 'CHANGED SIDES!']
} satisfies Record<string, string[]>
export type Shout = keyof typeof SHOUTS

export const RESULTS = {
  red: 'Red-Peels take the round', gold: 'Golden-Eyes take the round', even: 'Round tied',
  held: 'The trench held!', broken: 'The trench fell.\nThe machine creeps closer.',
  leadRed: 'Red-Peels lead.\nGolden-Eyes dig fast.', leadGold: 'Golden-Eyes lead.\nRed-Peels dig fast.',
  won: ['The Summit Clod is yours. Enjoy the sunlight while the topsoil lasts.', 'That round is yours. Your roots are drinking deep tonight.', 'Well dug. They will be sweeping your dirt off their boots all week.'],
  lost: ['They took the hill, sure, but you carved an insult under their porch.', 'They got the top this time. Next round, dig smarter underneath.', 'A rough round, nothing worse. Your tunnels are still warm and dry.'],
  tied: ['Dead even on the grass. Both clans go back down muddy and proud.', 'Nobody won that round, though the worms enjoyed the show.'],
  end: 'One root, warm winter'
}
/** What is said after a round: the result first, and then both heroes have a word. In seconds. */
export function aftermath(act: number, won: number) {
  const side = won === 0 ? 'red' : won === 1 ? 'gold' : 'even', result = act === 3 ? won === 2 ? RESULTS.held : RESULTS.broken : act === 4 && won >= 0 ? won ? RESULTS.leadGold : RESULTS.leadRed : RESULTS[side]
  let t = Math.max(2, (clipOf('narrator', result)?.[1] ?? 0) + .4)
  const talks = (act === 1 || act === 2 ? BETWEEN[`act${act}`][side] : []).map(([who, line, mood]) => {
    const from = t, long = clipOf(who, line)?.[1] ?? 1.6
    t += Math.max(2.2, long + .5)
    return { who, line, mood, from, quiet: from + long, to: t }
  })
  return { result, talks, time: Math.max(6.4, t + .3) }
}

export const LESSON = [
  { tv: 'Dig up to the grass', laptop: 'Hold the mouse button and drag up, all the way to the grass.', more: 'Press anywhere above your potato and keep the button down.', done: 'Tunnel open' },
  { tv: 'Grow a troop', laptop: 'Press Space to grow a troop. Look up at the TV as it comes out.', more: 'Press Space now. Each troop costs one drop of water.', done: 'Troop on the hill' },
  { tv: 'Pop up,\nslam your sprout', laptop: 'Dig under your sprout, on the {side}. Press W, then press Space.', more: 'Dig under your leaves on the TV. Press W to pop up, then press Space.', done: 'Nice slam' },
  { tv: 'Push up\na fake sprout', laptop: 'Point and press Q for a fake sprout. If they slam it, they get stunned.', more: 'Move your pointer and press Q. Fake and real leaves look the same.', done: 'Lesson done' }
]
export const HINTS = {
  switch: 'Press E to switch troops.',
  flood: 'You are in their tunnel. Press Space to flood it.',
  dive: 'Press W to dive before the sun turns you green.',
  dry: 'No water. Dig to a blue pocket, or wait for a drop.',
  noExit: 'Your troops have no way out. Dig up to the grass.',
  thief: 'They are in your root, stealing water. Go and bump them out.',
  water: 'Water. Your root drinks it while nobody else taps it.',
  compost: 'Compost. Your next five troops grow big.',
  boulder: 'Press Space to smash it.',
  push: 'Press Space together. Count to three out loud.',
  abroad: 'You are on the other laptop. Steer from the middle of your screen.'
}
export const UNITS = [
  { name: 'Spudling', about: 'Quick, and hits up close' },
  { name: 'Jacket', about: 'Foil shield. Takes the blows first' },
  { name: 'Rotter', about: 'Its stink makes enemies run' },
  { name: 'Sweet Talker', about: 'Talks one enemy into joining you' }
]
/** True, all of it. For the laptop while the TV tells the story. */
export const LORE = [
  'Too much sunlight turns a potato green and bitter, which spoils the mood.',
  'A potato’s eyes cannot see you, though they do sprout new stems.',
  'Potatoes are swollen stems, not roots, though few gardeners argue the point.',
  'Gardeners sprout seed potatoes on a windowsill first. They call it chitting.',
  'Colorado beetles adore potato leaves. Potatoes rarely invite them.',
  'Plant one seed potato in spring and it quietly clones a whole family.',
  'Farmers pile extra dirt over potatoes to keep the sunlight away.',
  'A potato is about eighty percent water, making every spud mostly puddle.',
  'Sweet potatoes belong to a different plant family and only borrow the name.',
  'In 1995 potatoes were grown in space, proving dirt is optional.',
  'Potatoes first grew high in the Andes, long before anyone owned a hill.',
  'Potato leaves are mildly toxic, so leave the salad to the beetles.',
  'Over four thousand kinds of potato exist, and most disagree on politics.',
  'Even in a dark cupboard, a potato breathes slowly, like a sleeper.',
  'A potato keeps much of its fibre in its jacket, so leave yours on.',
  'Potatoes grow in red, gold, white and deep purple, depending on the clan.'
]
/** What Thresher #9 says while its horn sounds */
export const JINGLE = ['Two quick honks, stand clear!', 'Safety blades are rolling near!', 'Tidy rows where I go,', 'Mind your boots down below!']

/** Everything that somebody says, once each: what the recordings are made from. `call` is how the storyteller shouts. */
export function everyLine(): { who: Voice; text: string; mood: Mood | 'call' }[] {
  const all: [who: Voice, line: string, mood: Mood | 'call'][] = []
  for (const { who, line, mood } of Object.values(SCENES).flat()) all.push([who, line, mood])
  for (const talks of Object.values(BETWEEN)) all.push(...Object.values(talks).flat())
  for (const act of [1, 3, 4]) for (const won of [-1, 0, 1, 2]) all.push(['narrator', aftermath(act, won).result, 'call'])
  all.push(['narrator', RESULTS.end, 'happy'], ['narrator', LESSON[3]!.done, 'happy'])
  for (const { tv } of LESSON) all.push(['narrator', tv, 'happy'])
  for (const [tv] of Object.values(OBJECTIVES)) all.push(['narrator', tv!, 'call'])
  for (const [what, lines] of Object.entries(SHOUTS)) if (what !== 'honk') for (const line of lines) all.push(['narrator', line, 'call'])
  for (const line of JINGLE) all.push(['thresher', line, 'happy'])
  return [...new Map(all.map(([who, line, mood]) => [`${who}: ${aloud(line)}`, { who, text: aloud(line), mood }])).values()]
}
