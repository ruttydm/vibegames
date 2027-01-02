import type { Mood } from '../spud/potato'
import { CLIPS } from './voices'

/** The story. Everything on the TV is read from 3 metres: at most 2 lines. Whole sentences that somebody would really say: fragments sound like a robot. Jokes live here, never in an instruction. */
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
    shot('narrator', 'There was a hill once,\nno bigger than a barn.', 'happy', 3.6),
    shot('narrator', 'Two potato clans lived under it,\nand neither would share.', 'angry'),
    shot('narrator', 'Up in the grass,\nthey fought over every raindrop.', 'brave'),
    shot('narrator', 'And down in the dark,\nthey hid their tunnels.', 'smug'),
    shot('narrator', 'Then, one evening,\nthe old iron beast woke up.', 'scared', 4.4),
    shot('marrow', 'By right of root, madam,\nthis hill belongs to us!', 'smug', 3.8),
    shot('bramble', 'A fat worm went left this morning.\nThat means you lose, General!', 'happy', 3.8)
  ],
  act1: [
    shot('narrator', 'And then, at last,\nit started to rain.', 'happy'),
    shot('marrow', 'Those Golden-Eyes drank our soil dry,\nall summer long!', 'angry', 3.6),
    shot('bramble', 'Well, your shiny boots\nstamped the ground shut!', 'angry', 3.6),
    shot('marrow', 'Form ranks, everybody!\nWe march for that puddle!', 'brave'),
    shot('bramble', 'I saw two worms crossing.\nSo that puddle is ours.', 'smug')
  ],
  act2: [
    shot('narrator', 'Then the wind turned cold,\nand frost was not far off.', 'scared', 3.6),
    shot('narrator', 'But on the old slope,\nthe compost was steaming.', 'happy'),
    shot('bramble', 'Black gold! Quick, fetch it\nbefore Marrow sees!', 'happy'),
    shot('marrow', 'Not bad, scout, not bad at all.\nBut the feast is mine!', 'smug', 3.6),
    shot('bramble', 'You be careful, General.\nOld iron wakes up at night.', 'scared', 3.8)
  ],
  act3: [
    shot('narrator', 'The sun went down,\nand the barn doors swung open.', 'scared', 3.8),
    shot('thresher', 'Good evening, rows one to forty!\nDo mind your toes!', 'happy', 4),
    shot('narrator', 'It shook the whole hill,\nand the beetles came out hungry.', 'shock'),
    shot('bramble', 'Every worm just ran for it!\nCome on, guard the trench!', 'scared'),
    shot('marrow', 'Then we hold the water together,\nand settle our score tomorrow!', 'brave', 3.8),
    shot('both', 'When the lights come,\nget under!', 'scared')
  ],
  act4: [
    shot('narrator', 'And deep down, below them all,\nlay one enormous root.', 'shock', 3.8),
    shot('bramble', 'Now wait a minute.\nYour dirt runs straight into mine!', 'shock'),
    shot('marrow', 'Then we shall fight for it\nfrom underneath!', 'brave'),
    shot('marrow', 'Whoever holds the most knots\ntakes the lead. Agreed?', 'smug'),
    shot('bramble', 'You have a deal, General!\nAnd the loser digs the flanks.', 'happy')
  ],
  act5: [
    shot('narrator', 'Row thirty-eight was done.\nThere were only two more to go.', 'scared', 3.8),
    shot('thresher', 'It is almost time for tea, friends!\nKeep your arms inside, please!', 'happy', 4),
    shot('bramble', 'Knock that wall down!\nFrom now on, we share one tunnel!', 'brave'),
    shot('marrow', 'My ranks are yours, scout!\nDig the ground from under its feet!', 'brave'),
    shot('both', 'For the whole hill!', 'angry', 3)
  ],
  sunk1: [
    shot('thresher', 'Whoopsie! That was a soft patch.\nLet me try the right side!', 'shock', 4),
    shot('marrow', 'Over to you, scout!\nWe are right behind you!', 'brave')
  ],
  sunk2: [
    shot('thresher', 'We are nearly finished, friends!\nThis rock will surely hold me!', 'angry', 4),
    shot('bramble', 'There is only one rock left!\nCome on, push it with me!', 'brave')
  ],
  collapse: [
    shot('both', 'Now!', 'angry', 3.6),
    shot('thresher', 'Row forty... is all... done...', 'sleepy', 6),
    shot('narrator', 'And then it was quiet,\nall over the hill.', 'sleepy', 4.4)
  ],
  epilogue: [
    shot('narrator', 'That winter,\nthe snow lay deep on the hill.', 'sleepy', 4.4),
    shot('narrator', 'But down below,\nthe old iron engine stayed warm.', 'happy', 4),
    shot('narrator', 'So both clans sat around it,\nshoulder to shoulder.', 'happy', 4),
    shot('bramble', 'Hold on a minute.\nLook down that old tunnel!', 'shock', 3.6),
    shot('narrator', 'There were two long roots,\nand they met at one potato.', 'shock', 4.4),
    shot('marrow', 'Twenty seasons of war,\nand we all came from one dropped spud.', 'sad', 4.6),
    shot('bramble', 'Well, well, well.\nAt least the worms knew all along.', 'happy', 4),
    shot('marrow', 'Same root, eh? Fine.\nYou get Tuesday sun.', 'happy', 5.4)
  ]
}

type Talk = [who: 'marrow' | 'bramble', line: string, mood: Mood]
export const BETWEEN: Record<'act1' | 'act2', Record<'red' | 'gold' | 'even', Talk[]>> = {
  act1: {
    red: [['marrow', 'Now that is a textbook conquest!\nThe puddle is ours!', 'smug'], ['bramble', 'Oh, enjoy your mud bath.\nThe worms say the rain will turn.', 'smug']],
    gold: [['bramble', 'The Golden-Eyes drink first!\nDo check your map, General.', 'smug'], ['marrow', 'That was a minor setback!\nNext time we dig deeper!', 'angry']],
    even: [['marrow', 'One puddle each, then.\nThe next one decides it!', 'brave'], ['bramble', 'Dead even, would you believe it.\nAnd my cloak is soaked already.', 'happy']]
  },
  act2: {
    red: [['marrow', 'What fine, rich compost!\nIt is fit for my legion.', 'smug'], ['bramble', 'You stole that heap\nright from under our noses!', 'angry']],
    gold: [['bramble', 'Our roots will eat well\ntonight, General!', 'happy'], ['marrow', 'You are thieves in petals!\nGuard your tunnels!', 'angry']],
    even: [['bramble', 'Half a feast for each of us.\nThe next heap settles it.', 'smug'], ['marrow', 'Agreed, scout!\nMay the sharpest spade win.', 'brave']]
  }
}

export const TITLES = ['Rows and roots', 'First rain', 'Black gold', 'The truce', 'The taproot', 'Thresher #9']
/** What to do: on the TV, and in one sentence on the laptop */
export const OBJECTIVES = {
  act1: ['Get to the puddle,\nand hold it!', 'Send troops to the puddle. Have more troops there to fill your meter.'],
  act2: ['Go and grab three\nheaps of compost!', 'Have more troops than the enemy where the compost steams.'],
  act3: ['Guard the trench, and hide\nfrom the headlights!', 'Fight the beetles together. Be underground when the headlights come.'],
  act4: ['Tap more knots\nthan they do!', 'Dig to the glowing knots on the deep root. Hold more than they do.'],
  join: ['Now dig towards\neach other!', 'Dig to the edge of your screen. The other laptop is on the other side.'],
  under: ['Dig away the soil\nunder Thresher #9!', 'Dig away all the soil in the marked block. Press Space to smash boulders.'],
  jam: ['Jam the grille,\nand down it goes!', 'Hollow ground. One of you: press W, run to the open grille, then press Space.'],
  boulder: ['Push that boulder,\nboth together!', 'Go to the big boulder. Press Space at the same time.']
} satisfies Record<string, [string, string]>

/** As somebody would call it from the fence, not as a label: read it out loud first. */
export const SHOUTS = {
  sprout: ['LOOK, THE LEAVES ARE MOVING!', 'SOMETHING IS COMING UP!', 'WELL, THERE IS A NEW SPROUT!'],
  burst: ['AND OUT THEY COME!', 'UP COME THE TROOPS!', 'HERE COME THE SPUDS!', 'LOOK AT THEM GO!'],
  ambush: ['OH, WHAT AN AMBUSH!', 'THEY CAME UP RIGHT BEHIND THEM!', 'NOW THAT IS A DIRTY TRICK!'],
  stomp: ['OOH, SQUASHED IT FLAT!', 'AND THERE GOES A SPROUT!', 'FLAT AS A PANCAKE, FOLKS!', 'OH, THAT ONE NEVER HAD A CHANCE!'],
  fooled: ['HA! THAT ONE WAS A FAKE!', 'THERE WAS NOTHING UNDER IT!', 'OH, FOOLED BY A LEAF!'],
  flood: ['THERE GOES THEIR TUNNEL!', 'UP GOES THE WATER!', 'THEY FLOODED THE WHOLE THING!', 'SOMEBODY IS GETTING WET FEET!'],
  heroUp: ['LOOK WHO CAME UP TO FIGHT!', 'LOOK OUT FOR THE SLAM!'],
  green: ['THAT IS FAR TOO MUCH SUN!', 'OH DEAR, SOMEBODY IS TURNING GREEN!'],
  headlights: ['HEADLIGHTS! EVERYBODY DIG DOWN!', 'THE LIGHTS ARE COMING! HIDE!'],
  clear: ['THE LIGHTS ARE GONE, PHEW!', 'AND WE ARE ALL CLEAR!'],
  beetles: ['HERE COME THE BEETLES!', 'GUARD THAT TRENCH, QUICK!'],
  compost: ['LOOK, THE COMPOST IS STEAMING!', 'THERE IS FRESH BLACK GOLD!'],
  grabbed: ['AND THERE GOES A HEAP!', 'THEY TOOK ALL THAT COMPOST!'],
  knot: ['THEY TAPPED THE ROOT!', 'AND THAT IS ANOTHER ONE TAPPED!'],
  lead: ['AND THE LEAD CHANGES HANDS!', 'OH, HOW THE TABLES TURN!'],
  tenLeft: ['ONLY TEN SECONDS LEFT, FOLKS!'],
  honk: ['HONK! SPIKES DOWN!', 'WATCH THE SPIKES!'],
  radiator: ['THE RADIATOR IS OPEN! HIT IT!', 'GO ON, SLAM THAT GRILLE!'],
  stalled: ['HA! THE ENGINE STALLED!', 'LISTEN TO THAT, IT IS CHOKING!'],
  joined: ['AND NOW IT IS ONE TUNNEL!'],
  crossing: ['OFF TO THE OTHER SIDE WE GO!', 'THEY CROSSED THE BORDER!'],
  boulder: ['BOTH OF YOU, PUSH!'],
  cracked: ['IT CRACKED! ONE MORE TIME!', 'TOGETHER NOW! AGAIN!'],
  sinking: ['THE GROUND IS GIVING WAY!', 'IT IS SINKING! KEEP GOING!'],
  refill: ['OH NO, IT STAMPED IT SHUT!'],
  swayed: ['TALKED RIGHT INTO IT!', 'WELL, THAT ONE CHANGED SIDES!']
} satisfies Record<string, string[]>
export type Shout = keyof typeof SHOUTS

export const RESULTS = {
  red: 'The Red-Peels\ntake this round!', gold: 'The Golden-Eyes\ntake this round!', even: 'Well, would you look\nat that. It is a tie!',
  held: 'The trench held,\nall night long!', broken: 'The trench fell,\nand the machine creeps closer!',
  leadRed: 'The Red-Peels are ahead,\nbut it is not over yet!', leadGold: 'The Golden-Eyes are ahead,\nbut it is not over yet!',
  won: ['The Summit Clod is yours. Enjoy the sunlight while the topsoil lasts.', 'That round is yours. Your roots are drinking deep tonight.', 'Well dug. They will be sweeping your dirt off their boots all week.'],
  lost: ['They took the hill, sure, but you carved an insult under their porch.', 'They got the top this time. Next round, dig smarter underneath.', 'A rough round, nothing worse. Your tunnels are still warm and dry.'],
  tied: ['Dead even on the grass. Both clans go back down muddy and proud.', 'Nobody won that round, though the worms enjoyed the show.'],
  end: 'One root,\nand one warm winter'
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
  { tv: 'First, dig your way\nup to the grass!', laptop: 'Hold the mouse button and drag up, all the way to the grass.', more: 'Press anywhere above your potato and keep the button down.', done: 'Tunnel open' },
  { tv: 'Now grow\nyour very first troop!', laptop: 'Press Space to grow a troop. Look up at the TV as it comes out.', more: 'Press Space now. Each troop costs one drop of water.', done: 'Troop on the hill' },
  { tv: 'Pop up there,\nand slam your own sprout!', laptop: 'Dig under your sprout, on the {side}. Press W, then press Space.', more: 'Dig under your leaves on the TV. Press W to pop up, then press Space.', done: 'Nice slam' },
  { tv: 'And now, push up\na fake one!', laptop: 'Point and press Q for a fake sprout. If they slam it, they get stunned.', more: 'Move your pointer and press Q. Fake and real leaves look the same.', done: 'That is all there is to it' }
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
