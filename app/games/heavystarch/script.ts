import type { Mood } from '../spud/potato'
import type { Part, StationId } from './plan'
import { CLIPS } from './voices'

/** Every word of the story. Somebody says each of these out loud: after a change run `bun scripts/voices/say.ts`. */
export type Speaker = 'kip' | 'russet' | 'appraiser' | 'garnet' | 'grandpa' | 'narrator'
/** What the camera shows in the opening */
export type View = 'valley' | 'arrive' | 'pair' | 'empty' | 'saw' | 'halves' | 'inside' | 'crowd' | 'county' | 'goal'
export type Line = [who: Speaker, text: string, mood: Mood, view?: View]
export type SceneId = 'prologue' | 'duel1_intro' | 'duel1_kipwins' | 'duel1_russetwins' | 'raid_intro' | 'raid_win' | 'duel2_intro' | 'duel2_kipwins' | 'duel2_russetwins'
  | 'stand_intro' | 'clamp' | 'boss_intro' | 'boss_phase2' | 'boss_phase3' | 'boss_final' | 'epilogue'
export const SPEAKERS: Record<Speaker, { name: string; ink: string }> = {
  kip: { name: 'Kip', ink: '#ff6a52' }, russet: { name: 'Russet', ink: '#6db4ff' }, appraiser: { name: 'The Appraiser', ink: '#c9d3dc' },
  garnet: { name: 'Garnet', ink: '#ffb070' }, grandpa: { name: 'Grandpa Yukon', ink: '#ffdf8f' }, narrator: { name: '', ink: '#fff3da' }
}

export const SCENES: Record<SceneId, Line[]> = {
  prologue: [
    ['narrator', 'This is Starch Valley. Two hundred potatoes, and not one quiet morning.', 'happy', 'valley'],
    ['narrator', 'Grandpa Yukon looked after all of it, with one brass walker.', 'happy', 'arrive'],
    ['narrator', 'It took two to drive it. His grandsons, Kip and Russet.', 'happy', 'pair'],
    ['narrator', 'Then Grandpa was gone. He left one machine, and no will.', 'sad', 'empty'],
    ['russet', 'The eldest gets the machine. That is simply the law.', 'smug'],
    ['kip', 'You never even greased the knees!', 'angry'],
    ['narrator', 'So they settled it fairly. With a hacksaw.', 'sleepy', 'saw'],
    ['narrator', 'That was six winters ago. They have been shooting at each other ever since.', 'sleepy', 'halves'],
    ['kip', 'I got the red half. The good half!', 'smug'],
    ['russet', 'And I have the blue half. The half with the brains.', 'smug'],
    ['narrator', 'Each brother runs his own half from the inside. Loading, stoking, and aiming.', 'happy', 'inside'],
    ['narrator', 'And out here, the whole valley gets to see what comes of it.', 'happy', 'crowd'],
    ['narrator', 'But today, somebody else came to look.', 'shock', 'county'],
    ['appraiser', 'Good afternoon. What a lovely driveway. I have come to flatten it.', 'happy'],
    ['narrator', 'One whole walker could stop that thing. Two halves? Not a chance.', 'shock', 'goal'],
    ['russet', 'He is standing on my gravel.', 'angry'],
    ['kip', 'Your gravel? Right. To the cannons!', 'angry']
  ],
  duel1_intro: [
    ['russet', 'Fresh brass in the scrap pit.', 'happy'],
    ['kip', 'Dibs on the good gears.', 'brave'],
    ['russet', 'You only bend good gears, Kip.', 'angry'],
    ['kip', 'Winner picks first. Loser sweeps up.', 'smug'],
    ['russet', 'Prepare to meet a broom.', 'smug']
  ],
  duel1_kipwins: [
    ['kip', 'Ha! Still got the faster claw.', 'happy'],
    ['russet', 'Lucky bounce off my good leg.', 'angry'],
    ['kip', 'Grab the broom, Mister Tidy.', 'smug']
  ],
  duel1_russetwins: [
    ['russet', 'Precision beats reckless kicking every time.', 'smug'],
    ['kip', 'My wooden leg hit a pebble!', 'angry'],
    ['russet', 'Excuses belong in the cellar, Kip.', 'smug']
  ],
  raid_intro: [
    ['appraiser', 'Afternoon, gentlemen. Checking your property lines.', 'happy'],
    ['appraiser', 'Deploying courtesy repo drones now.', 'sleepy'],
    ['russet', 'Ugh! One is chewing my roof!', 'scared'],
    ['kip', 'I cannot shoot my own back!', 'shock'],
    ['russet', 'Shoot mine off. I’ll clear yours.', 'brave'],
    ['kip', 'Fine, but I am saving you!', 'angry']
  ],
  raid_win: [
    ['appraiser', 'Unfortunate. Filing a minor repair slip.', 'sad'],
    ['kip', 'You are welcome for my aim.', 'smug'],
    ['russet', 'I cleared four off your stack.', 'angry'],
    ['kip', 'You missed the ugly one.', 'smug']
  ],
  duel2_intro: [
    ['kip', 'Wait. Is that Grandpa’s cellar crate?', 'shock'],
    ['russet', 'Sealed before the last frost.', 'sad'],
    ['russet', 'Every hit rolls that cart closer.', 'brave'],
    ['kip', 'Whoever pulls it home keeps it.', 'brave'],
    ['russet', 'Hands off. Grandpa trusted the eldest.', 'angry']
  ],
  duel2_kipwins: [
    ['russet', 'My pole! The rim is giving!', 'scared'],
    ['kip', 'Got you! Don’t make it weird.', 'brave'],
    ['russet', 'I had my balance. Open it.', 'smug'],
    ['kip', 'Heavy Starch. And Grandpa’s tape.', 'shock']
  ],
  duel2_russetwins: [
    ['kip', 'Whoa! No footing! Hold on!', 'scared'],
    ['russet', 'Stop wriggling. I have your frame.', 'brave'],
    ['kip', 'I was just checking the drop.', 'smug'],
    ['russet', 'Look inside. Heavy Starch. His tape.', 'shock']
  ],
  stand_intro: [
    ['appraiser', 'Notice of seizure. Please hold still.', 'sleepy'],
    ['kip', 'My pole snapped! I can’t walk!', 'scared'],
    ['russet', 'Look at your seam. Our saw marks.', 'shock'],
    ['kip', 'Still a match, after six years.', 'sad'],
    ['russet', 'Winch on three. Both cranks together.', 'brave'],
    ['kip', 'For once, I am counting with you.', 'brave']
  ],
  clamp: [
    ['russet', 'Keep pulling! Don’t slip now!', 'brave'],
    ['kip', 'Both eyes! Look at the grin!', 'happy'],
    ['russet', 'Feels balanced. Like Sunday at Grandpa’s.', 'sad'],
    ['kip', 'Missed the other half, big brother.', 'sad'],
    ['russet', 'Shut up and load the rack.', 'happy']
  ],
  boss_intro: [
    ['appraiser', 'Oh dear. An unpermitted structural merger.', 'shock'],
    ['appraiser', 'I must file a formal objection.', 'sleepy'],
    ['appraiser', 'Do hurry. I clock out at five.', 'sleepy'],
    ['russet', 'Pass me shells through the hatch!', 'brave'],
    ['kip', 'Red feeds, blue shoots! Let’s go!', 'happy']
  ],
  boss_phase2: [
    ['appraiser', 'Blue cannon is now non-compliant.', 'sleepy'],
    ['russet', 'My breech is sealed! Swap jobs!', 'shock'],
    ['kip', 'Feed them through! My turn to shoot!', 'happy']
  ],
  boss_phase3: [
    ['appraiser', 'It is four fifty. Overtime is denied.', 'angry'],
    ['russet', 'Both racks open! Both cannons live!', 'brave'],
    ['kip', 'Throw everything both ways!', 'brave']
  ],
  boss_final: [
    ['appraiser', 'Main vault exposed. Please don’t touch.', 'scared'],
    ['kip', 'Load Grandpa’s Heavy Starch! Right now!', 'brave'],
    ['russet', 'Both triggers. Same heartbeat, Kip.', 'brave']
  ],
  epilogue: [
    ['appraiser', 'Five o’clock. File closed. Good evening.', 'sleepy'],
    ['kip', 'Wait. Someone is in that cab.', 'shock'],
    ['russet', 'Garnet? Grandpa’s old mechanic?', 'shock'],
    ['garnet', 'Took you two long enough, honestly.', 'sleepy'],
    ['kip', 'You work for the county now?', 'angry'],
    ['garnet', 'I filed the papers myself, boys.', 'smug'],
    ['russet', 'You nearly shredded our whole yard!', 'angry'],
    ['garnet', 'Only thing loud enough to reunite you.', 'sad'],
    ['grandpa', 'Boys, one leg never climbed a hill.', 'happy'],
    ['grandpa', 'Stop peeling each other. Share the roast.', 'happy'],
    ['garnet', 'Now put the kettle on.', 'sleepy'],
    ['garnet', 'You welded the left hip upside down.', 'smug']
  ]
}
/** One line before each practice beat: what to do, in the brothers' own words */
export const LESSON: Line[] = [
  ['russet', 'Practice first. Load a shell, and hit the hay.', 'smug'],
  ['kip', 'Hammer coming! Hold on to that shield lever!', 'happy'],
  ['russet', 'Feed your boiler some coal. Then jump over that log.', 'smug'],
  ['kip', 'Crows! Blow the whistle, Russ!', 'shock'],
  ['kip', 'Done practising. First dent buys dinner!', 'brave']
]
/** What the quicker brother says while he waits */
export const WAITING: [Line, Line] = [['kip', 'Come on, Russ! I’m growing roots here!', 'smug'], ['russet', 'Do let me know when you’re ready, Kip.', 'smug']]
/** When both have done it */
export const PRAISE = ['DIRECT HIT!', 'SOLID BLOCK!', 'CLEAN JUMP!', 'ALL CLEAR!', 'FIRST DENT!']
/** What the knocked-out giant says */
export const DOWN: Line[] = [
  ['kip', 'Ow. My mash is in my boots.', 'sleepy'],
  ['russet', 'Even Yukon fell off the porch.', 'brave'],
  ['kip', 'Right. Round two. No mercy.', 'happy']
]
const LEAD = 20, TAIL = 24, BREATH = 11
/** The recording of a line: its file, and how many ticks it takes */
export const clipOf = (who: Speaker, text: string) => CLIPS[`${who}: ${text}`]
/** How long a line stays up, in ticks: as long as somebody says it, and a breath */
export const lineTicks = ([who, text]: Line) => {
  const clip = clipOf(who, text)
  return clip ? clip[1] + BREATH : 42 + text.split(' ').length * 9
}
export const sceneTicks = (id: SceneId) => SCENES[id].reduce((sum, line) => sum + lineTicks(line), LEAD + TAIL + (EXTRA[id] ?? 0))
/** Time for the picture alone, or for the title of the act, before the first line */
const EXTRA: Partial<Record<SceneId, number>> = { prologue: 75, duel1_intro: 85, raid_intro: 85, duel2_intro: 85, stand_intro: 90, boss_intro: 85, clamp: 110, epilogue: 130, duel2_kipwins: 30, duel2_russetwins: 30 }
/** Which line is up `t` ticks into a scene, and how far into it */
export function lineAt(lines: Line[], t: number, lead = LEAD) {
  let at = t - lead
  for (let i = 0; i < lines.length; i++) {
    const long = lineTicks(lines[i]!)
    if (at < 0) return { i: i - 1, line: undefined, part: 0 }
    if (at < long) return { i, line: at < long - 5 ? lines[i] : undefined, part: at / long }
    at -= long
  }
  return { i: lines.length, line: undefined, part: 1 }
}
export const sceneLine = (id: SceneId, t: number) => lineAt(SCENES[id], t, LEAD + (EXTRA[id] ?? 0))
export const sceneLead = (id: SceneId) => LEAD + (EXTRA[id] ?? 0)

type Talk = [text: string, mood: Mood]
export const BARKS: Record<string, Talk[]> = {
  kip_hit: [['Hey! That dent was load-bearing!', 'angry'], ['My soup just hit the ceiling!', 'shock'], ['Quit shaking my good wheel!', 'angry'], ['Ow! Right in the boiler!', 'scared'], ['That barely chipped my paint!', 'smug'], ['Whoa, easy on the mash!', 'shock']],
  russet_hit: [['You knocked my wrenches off!', 'angry'], ['Watch the finish, you brute!', 'angry'], ['That valve was freshly calibrated!', 'sad'], ['Mind the paintwork, little brother!', 'angry'], ['Uncivilised! Completely uncalled for!', 'shock'], ['Now my ledger is bruised!', 'sad']],
  kip_lands: [['Right on the shiny lid!', 'happy'], ['Boom! Straight from the cellar!', 'happy'], ['Bet that scrambled your wrenches!', 'smug'], ['How about that for aim?', 'smug'], ['Freshly mashed, delivered hot!', 'happy'], ['Keep the change, Mister Neat!', 'smug']],
  russet_lands: [['Filed cleanly under direct hit.', 'smug'], ['Measure twice, blast once.', 'smug'], ['Mind your sprouts down there.', 'happy'], ['Textbook arc. Pure Yukon form.', 'smug'], ['Try kicking that leak shut.', 'smug'], ['Precision wins the driveway.', 'happy']],
  kip_block: [['Nope! Not in my house!', 'happy'], ['Nice try, kettle head!', 'smug'], ['Bounced right off my skin!', 'happy'], ['Missed me by a furrow!', 'smug']],
  russet_block: [['Predictable. Completely read that.', 'smug'], ['Proper timing beats brute force.', 'smug'], ['Not a scratch on brass.', 'happy'], ['You telegraph every single shot.', 'smug']],
  kip_coop: [['I had it! Mostly. Thanks.', 'smug'], ['Fine. Decent shot, I guess.', 'happy'], ['Still owe me for Tuesday.', 'smug'], ['Almost missed my stack, though.', 'angry'], ['Okay, yeah. Good eye, Russ.', 'happy']],
  russet_coop: [['Acceptable timing. Thank you, Kip.', 'happy'], ['You nearly singed my roof.', 'angry'], ['I suppose that was helpful.', 'smug'], ['Lucky shot. Keep it up.', 'happy'], ['Well done. Do not gloat.', 'smug']],
  kip_boss: [['Catch it! Coming through hot!', 'brave'], ['Just like old times!', 'happy'], ['Keep steaming! Got your back!', 'brave'], ['Look at us go, Russ!', 'happy'], ['Feed the beast, big brother!', 'brave']],
  russet_boss: [['Coming through! Catch it cleanly!', 'brave'], ['Good hands, Kip! Keep moving!', 'happy'], ['Together now! Watch that drawer!', 'brave'], ['Grandpa would love this noise.', 'happy'], ['Left hip holds! Fire away!', 'brave']],
  appraiser_attack: [['Terribly sorry. Standard assessment volley.', 'sleepy'], ['Pardon the noise. Just procedure.', 'sleepy'], ['Excuse me. Routine property shelling.', 'happy'], ['Apologies. Form twelve requires explosions.', 'sleepy'], ['Mind your heads. Paperwork incoming.', 'happy'], ['So sorry. This ruins my afternoon.', 'sad'], ['Forgive the soot. County policy.', 'sleepy'], ['Nothing personal. Merely balancing accounts.', 'happy'], ['Regrettably, I must flatten that.', 'sad'], ['Pardon me. Signing in triplicate.', 'sleepy']],
  appraiser_hold: [['Please hold. Your seizure matters.', 'sleepy'], ['Charging cannon. Enjoy light brass.', 'happy'], ['Moment please. Locating your file.', 'sleepy'], ['You are first in queue.', 'happy'], ['Hold music engaged. Nearly five.', 'sleepy']],
  appraiser_hurt: [['Oh! You bent drawer four!', 'shock'], ['Unfiled impact! My tabs!', 'angry'], ['Now I must redo Friday!', 'angry'], ['Goodness, watch the chrome trim!', 'shock'], ['That’s coming off your deposit!', 'angry'], ['Ouch. Who stapled that shell?', 'shock']]
}

export const SHOUTS = {
  hot: 'BOILER RUNNING HOT!', fry: 'FRY LANCE! SHIELD UP!', mash: 'MASH MORTAR! JUMP!', tots: 'TOT SWARM! BLOW WHISTLE!', drones: 'SHOOT YOUR BROTHER’S DRONES!', hatch: 'HATCH OPEN, THROW!',
  crank: 'CRANK TOGETHER!', together: 'FIRE TOGETHER!', duel: 'BRACE FOR CANNON!', boss: 'STOP THE APPRAISER!', clamp: 'CLANG!', carrier: 'HIT THE CARRIER!', swap: 'SWAP JOBS!', both: 'THROW BOTH WAYS!', won: 'DRAWER SMASHED!', blown: 'BOILER BLEW!', nosteam: 'OUT OF STEAM!', first: 'FIRST HIT WINS!'
}

/** What the storyteller calls out with a shout. What comes often has more than one way to say it. */
export const CALLS: Partial<Record<keyof typeof SHOUTS, string[]>> = {
  fry: ['Fry lance! Shields up!', 'Shield! Get that shield up!', 'Fry lance coming in! Shield!'], mash: ['Mash mortar! Jump!', 'Heads up, mortar! Jump, jump!', 'Big one falling! Jump!'], tots: ['Tot swarm! Blow the whistle!', 'Here come the tots! Whistle!', 'Swarm! Blow that whistle!'],
  drones: ['Shoot the drones off your brother!'], carrier: ['There is the carrier! Bring it down!'], hatch: ['The hatch is open! Throw those shells!'], crank: ['Crank it! Both of you, together!'], together: ['Both triggers! Fire together!'],
  duel: ['Brace yourselves! Cannons up!'], boss: ['Stop the Appraiser!'], swap: ['Swap jobs! Quick!'], both: ['Both cannons! Throw both ways!'], won: ['Drawer smashed!', 'There goes a drawer!', 'Right in the paperwork!'], first: ['First hit wins!']
}
/** The same for a practice beat that both have done */
export const CHEERS = ['Direct hit!', 'Solid block!', 'Clean jump!', 'All clear!', 'That is the first dent!']
/** The title of each act, out loud */
export const ACTS = ['', 'Act one. The scrap heap.', 'Act two. The repo drones.', 'Act three. Grandpa’s crate.', 'Act four. The last stand.', 'Act five. The Appraiser.']

export interface Aim { laptop: string; tv: string }
/** What to do now, in plain words. Keys only on the laptop. */
export const AIMS = {
  lesson: [
    { laptop: ['Pick up a shell with E.', 'Load the shell at the cannon with E.', 'Hold E to fire. Aim with W and S.'], tv: 'Fire a test shot' }, { laptop: ['Hold E at the shield lever.'], tv: 'Block the hammer' },
    { laptop: ['Pick up coal with E.', 'Feed the boiler with E.', 'Wait on the jump pad. Watch the TV. Jump with Space.'], tv: 'Jump the log' },
    { laptop: ['Hold E at the whistle.'], tv: 'Scare off the crows' }, { laptop: ['Watch the TV. Hit the other machine.'], tv: 'First hit wins' }
  ],
  done: 'Done. Fire spare shells while your brother finishes.',
  duel1: { laptop: 'Watch the TV. Block, jump, whistle, and fire back.', tv: 'Break your brother’s armour' },
  raid: { laptop: 'Shoot the drones off your brother.', tv: 'Clear your brother’s drones' },
  carrier: { laptop: 'Hit the carrier. Clear your brother’s drones first.', tv: 'Bring the carrier down' },
  duel2: { laptop: 'Hit your brother to pull the crate your way.', tv: 'Every hit pulls the crate' },
  stand: { laptop: 'Hold E at the winch, both at the same time.', tv: 'Crank the winch together' },
  supply: { laptop: 'Throw the shell with the drawer’s colour through the hatch.', tv: 'Match colour and height' },
  shoot: { laptop: 'Catch shells. Aim at the open drawer and fire.', tv: 'Match colour and height' },
  both: { laptop: 'Throw the colour your brother is missing.', tv: 'Two drawers, two cannons' },
  final: { laptop: 'Load Heavy Starch. Then both hold E at your cannon.', tv: 'Load it. Fire together' }
}

export const PART_WORDS: Record<Part, { name: string; does: string; note: string; by: 'kip' | 'russet'; icon: string }> = {
  double: { name: 'Twin breech', does: 'Your cannon holds two shells and fires both, one after the other.', note: 'Twice the boom, half the walking.', by: 'kip', icon: 'mdi:numeric-2-box-multiple' },
  springs: { name: 'Stomp springs', does: 'Jumping costs no steam. Your landing knocks your brother over.', note: 'Watch your neat little shelves now.', by: 'kip', icon: 'mdi:arrow-up-bold-box' },
  magnet: { name: 'Catcher shield', does: 'A shot you block drops a fresh shell on your top deck.', note: 'Return to sender. Properly stamped.', by: 'russet', icon: 'mdi:magnet' },
  pressure: { name: 'Foghorn whistle', does: 'Your whistle blows a blast of steam that stops every kind of shell.', note: 'Loud enough to settle any argument.', by: 'russet', icon: 'mdi:bullhorn' },
  belt: { name: 'Loader belt', does: 'Shells you drop on the middle deck roll to the cannon and load themselves.', note: 'Keep oven mitts clear.', by: 'russet', icon: 'mdi:arrow-right-bold-box' },
  sprinkler: { name: 'Steam sprinklers', does: 'Fires go out by themselves while you have steam.', note: 'Now I can stop kicking flames.', by: 'kip', icon: 'mdi:sprinkler-variant' }
}
/** The signs inside: Kip paints, Russet prints. */
export const SIGNS: Record<StationId | 'winch', [kip: string, russet: string]> = {
  rack0: ['Grab shells', 'Shell rack'], rack1: ['', ''], rack2: ['', ''], cannon: ['Boom', 'Main cannon'], boiler: ['Coal goes in', 'Steam boiler'], coal: ['Coal pile', 'Coal bunker'],
  shield: ['Hold for shield', 'Shield lever'], pad: ['Stomp to jump', 'Jump pad'], whistle: ['Loud whistle', 'Steam whistle'], hatch: ['Throw it here', 'Transfer hatch'], winch: ['Crank', 'Coupling winch']
}
export const RESULTS = {
  won: ['Bolt on the trophy. Just don’t admit your leg’s held on with tape.', 'Your half held together longer, which legally counts as winning.'],
  lost: ['Your boiler blew, your pride survived, and he’s bringing this up at dinner.', 'Your pole leg gave out, and he will mention it all winter.'],
  title: 'Driveway saved',
  end: 'The county rig is scrap, the walker is whole, and the kettle is finally on.'
}
export const AWARDS = [
  ['fired', 'Trigger-happy spud', 'shells fired'], ['blocked', 'Thickest skin', 'shots stopped'], ['coal', 'Chief stoker', 'coal shovelled'],
  ['fixed', 'Soggy jacket', 'repairs done'], ['caught', 'Hot potato hands', 'shells caught'], ['floored', 'Tumbled tuber', 'times knocked over']
] as const

/** Everything that somebody says, once each: what the recordings are made from */
export function everyLine(): Line[] {
  const all: Line[] = [...Object.values(SCENES).flat(), ...LESSON, ...WAITING, ...DOWN]
  for (const [list, talks] of Object.entries(BARKS)) for (const [text, mood] of talks) all.push([list.split('_')[0] as Speaker, text, mood])
  for (const { by, note } of Object.values(PART_WORDS)) all.push([by, note, 'smug'])
  for (const text of [...Object.values(CALLS).flat(), ...CHEERS]) all.push(['narrator', text, 'brave'])
  for (const text of [...ACTS.slice(1), RESULTS.end]) all.push(['narrator', text, 'happy'])
  return [...new Map(all.map(line => [`${line[0]}: ${line[1]}`, line])).values()]
}
