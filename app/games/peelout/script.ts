import { FRIEND, type Count, type Peel } from './engine'
import { leads } from './rooms/parts'

/** Every word of the game outside the story scenes. The TV never names a key: that is for the laptop. */
export interface Goal { tv: string; own: string }
type Pair = [violetta: string, lump: string]

export const PEOPLE = [
  { name: 'Violetta', about: 'Purple heirloom. Dramatic planner with a crisp collar.' },
  { name: 'Lump', about: 'Bargain russet. Bold roller with a flapping cape.' }
]
export const ROOM = ['The chopping board', 'The soapy sink', 'The stove', 'Under the colander', 'The freezer', 'The last stand']

/** What there is to do now. `i` is -1 on the TV. In a `corner`, the picture of the TV is at the top right of this screen. */
export function goal(p: Peel, i: number, corner = false): Goal {
  const { s } = p, { n } = s, o = s.spuds[i as 0 | 1], friend = s.spuds[i ? 0 : 1], have = p.holder, mine = i >= 0 && have === i
  const carry = (tv: string, take: string, out: string): Goal => ({ tv, own: mine ? out : have >= 0 && i >= 0 ? 'Roll into your friend with Shift to knock the sticker loose.' : take })
  const toss = (tv: string, where: string): Goal => ({ tv, own: o?.hands === FRIEND ? `Face ${where}. Press E to throw.` : friend.hands === FRIEND ? 'Hold on. Your friend throws you.' : leads(p, i) ? mine ? 'Put the sticker down with E. Then lift your friend.' : 'Stand by your friend. Press E to lift.' : 'Stand by your friend. Wait to be lifted.' })
  if (o?.jail) return { tv: 'Free your friend', own: 'You are trapped. Tap Space to shake the sieve.' }
  if (i >= 0 && friend.jail) return { tv: 'Free your friend', own: 'Roll into the sieve with Shift to free your friend.' }
  switch (s.act * 10 + s.step) {
    case 0: return { tv: 'Jump onto the butter', own: i >= 0 && n['did' + i] ? 'Well done. Wait for your friend.' : 'Move with WASD. Jump with Space. Drag the mouse to look.' }
    case 1:
      if (s.st < 210) return { tv: 'The cook is turning', own: corner ? 'Watch the cook at the top right. Press Tab to enlarge.' : 'Look at the TV. The cook is turning.' }
      return { tv: 'Hide from the cook', own: i >= 0 && n['hid' + i] ? 'Well hidden. Wait until the red light is gone.' : 'Stop behind the mug. Hold Shift to hide.' }
    case 2: {
      if (!p.mover('spoon').off) return { tv: 'Walk up the spoon', own: 'Walk up the wooden spoon.' }
      return toss('Throw your friend up', 'the spice jars')
    }
    case 3:
      if (s.st < 210) return { tv: 'Fight for the sticker', own: 'Work together to reach the exit. Now fight for the sticker.' }
      return carry('Only one carries it', 'Grab the sticker with E.', 'You are slower and easy to see. Reach the green gate.')
    case 10: return { tv: 'Hop across the plates', own: 'Jump from plate to plate to the sponge. They sink.' }
    case 11: return { tv: 'Pumps in this order', own: corner ? 'Check the top right for the order. Jump on the pumps.' : 'Jump on the pumps in the order on the TV.' }
    case 12: return { tv: 'Stand on the tap', own: p.solid(o?.on ?? -1)?.tag === 'valve' ? 'Stay here. Your friend can cross now.' : (n.dry ?? 0) >= 20 ? 'The tap is dry. Cross it and grab the sticker.' : 'Ride the foam up. One of you stands on the tap.' }
    case 13: return n.open ? carry('Out of the window', 'Grab the sticker with E.', 'Carry it out of the window.') : toss('Throw your friend: red chain', 'the red chain')
    case 20: return { tv: 'Only dark plates are safe', own: corner ? 'Check the top right for hot plates. Cross the dark ones.' : 'The TV shows which plate heats up next. Cross the dark ones.' }
    case 21: return { tv: 'Steam lifts your friend', own: !p.mover('towel').off ? 'Climb the towel.' : p.solid(o?.on ?? -1)?.tag === 'bellows' ? 'Stay here. Your friend can ride the steam.' : 'One stands on the bellows. One jumps into the steam.' }
    case 22: return { tv: 'Hop over the soup', own: 'Jump onto a ladle when it swings to you.' }
    case 23: return toss('Throw into the flour', 'the flour bowl')
    case 24: return n.open ? carry('Take it to the hood', 'Grab the sticker with E.', 'Carry it into the cooker hood.') : { tv: 'One on each button', own: 'Stand on one yellow button each, at the same time.' }
    case 30: return { tv: 'Bring two pins', own: s.things.some(q => q.kind === 'pin' && q.by === i && i >= 0) ? 'Stand at the glowing hinge. Stay out of the light.' : s.things.some(q => q.kind === 'pin' && q.by >= 0) ? 'Roll into your friend with Shift. Take the pin.' : 'Grab the pin with E. Stay out of the light.' }
    case 31: return { tv: 'Push the edge together', own: 'Stand side by side at the glow. Push the edge.' }
    case 40: return { tv: 'Mind the thin ice', own: corner ? 'Check the top right for thin ice. Roll away from the peas.' : 'The TV shows the thin ice. Roll away from the peas.' }
    case 41: return { tv: 'Break the ice together', own: 'Both roll into the ice block with Shift.' }
    case 42: return (n.frozen ?? -1) < 0 ? carry('Take it to the door', 'Grab the sticker with E.', 'Run for the open door.') : i === n.frozen ? { tv: 'Block the door', own: 'You are frozen. Only your friend can help.' } : { tv: 'Block the door', own: 'Press E at the red lever. The sticker holds the door.' }
    case 43: return i === n.frozen ? { tv: 'Pull your friend out', own: 'Your friend comes to get you.' } : { tv: 'Pull your friend out', own: o?.hands === FRIEND ? 'Pull your friend through the door.' : 'Press E at your frozen friend.' }
    case 50: return { tv: 'Bait him onto the butter', own: 'Stand by a butter dish. Jump away when his shadow comes.' }
    case 51: return toss('Throw at his hat', 'his tall hat')
    case 52: return { tv: 'Push the mill together', own: 'Stand side by side behind the pepper mill. Push.' }
    default: return carry('Take the sticker out', 'Grab the sticker with E.', 'Carry it out of the door.')
  }
}

/** When nothing happens for a while */
export const HINTS: Record<number, string> = {
  0: 'Walk up to the yellow butter. Press Space while you walk.', 1: 'Go behind the mug, stand still and hold Shift.', 2: 'One of you stands still. The other lifts with E, faces the jars and throws with E.', 3: 'Walk to the gold sticker and press E. To take it, roll into your friend.',
  10: 'Keep moving. Jump again as soon as you land.', 11: 'The TV shows three colours. Jump on the pumps from left to right.', 12: 'Stand still on the red tap. Your friend crosses the spout.', 13: 'Throw your friend at the red ball on the chain. Then carry the sticker out.',
  20: 'Wait on a dark plate. The TV blinks where it gets hot.', 21: 'The wooden bellows blow steam from the grate. Jump into it.', 22: 'Wait until a ladle is close. Then jump.', 23: 'The sticker is in the flour bowl. Throw your friend in.', 24: 'Each of you takes one button. Then the hood opens.',
  30: 'The bright ring shows the hinge. Hold the pin there until it clicks.', 31: 'Walk against the edge together and keep walking.',
  40: 'Ice with cracks breaks. Walk on the clear tiles.', 41: 'Hit the block at the same time. Or throw your friend at it.', 42: 'The lever next to the door is red. Press E there.', 43: 'Lift your frozen friend with E and walk out of the door.',
  50: 'Make noise by a dish. Run when the shadow covers you.', 51: 'He is dizzy. Lift your friend with E, face the hat, press E.', 52: 'Both of you walk against the mill, toward the cook.'
}

/** Big words on the TV */
export const SHOUTS: Record<string, string[]> = {
  look: ['HE’S LOOKING HERE!', 'EYES ON YOU!'], heard: ['HE HEARD THAT!', 'TOO LOUD!'], hand: ['WATCH THE HAND!', 'HAND COMING DOWN!'], masher: ['DODGE THE MASHER!', 'MASHER INCOMING!'], cloth: ['CLOTH SWEEP!', 'JUMP THE CLOTH!'],
  caught: ['CAUGHT!', 'UNDER THE SIEVE!'], free: ['FREE AGAIN!', 'BACK IN PLAY!'], prize: ['GRADE A!', 'STICKER GRABBED!'], loose: ['GRAB THE STICKER!', 'LOOSE STICKER!'], far: ['WHAT A THROW!', 'FLYING POTATO!'], betray: ['COLD BETRAYAL!', 'SO MUCH FOR FRIENDS!'],
  close: ['SO CLOSE!', 'BARELY MADE IT!'], door: ['THE WAY OUT IS OPEN!'], flour: ['FLOUR COVER!'], slip: ['CHEF DOWN!', 'HE SLIPPED!'], hat: ['DIRECT HAT HIT!', 'RIGHT ON THE HAT!'], throw: ['THROW YOUR PARTNER!'], push: ['ONE LAST PUSH!'], shatter: ['ICE BROKEN!']
}

export const BARKS: Record<string, [violetta: string[], lump: string[]]> = {
  lifted: [['Hands off, you messy russet!', 'Careful with my paper collar!', 'Put royalty down at once!', 'You are smudging my purple!', 'At least carry me properly.'], ['Free ride! Go faster!', 'Careful, my cape is flapping!', 'Higher! I want the view!', 'Hey, grab my good cheek!', 'Taxi! Take me to snacks!']],
  thrown: [['Watch my glorious landing!', 'I fly with pure grace!', 'You call that an aim?!', 'Do not bruise my skin!', 'Behold, a flying star!'], ['Here comes the bargain bomb!', 'Look out below!', 'Best idea all day!', 'Hope my face softens this!', 'Zoom! Watch the cape fly!']],
  caught: [['A cage? For royalty?!', 'Ruining my big escape!', 'Break this trap, quickly!', 'The lighting in here hurts.', 'Do not leave me here!'], ['Hey, I can see holes!', 'Little help? I am stuck!', 'Roll into it! Smash it!', 'Well, this is cosy. Not.', 'Free me, I owe you!']],
  freed: [['About time you arrived.', 'My hero. Do not brag.', 'I was almost out myself.', 'Fine, that was rather brave.', 'Thank you. Never mention it.'], ['Nice bump! Knew you cared!', 'Freedom! And my cheek survived!', 'You saved my bargain skin!', 'Best friend for five seconds!', 'Boom! Never doubted you once!']],
  prize: [['Gold suits purple so well.', 'Grade A, as nature planned.', 'Stand back and admire perfection.', 'Heavy is the royal crown.', 'Keep up, bargain-bin friend.'], ['Look! I am fancy now!', 'Shiny! Try to catch me!', 'Half price, hundred percent gold!', 'Mine! No bumping allowed!', 'Heavy sticker, happy Lump!']],
  lost: [['Theft! In broad kitchen light!', 'Give back my crown, brute!', 'That tackle was terribly rude!', 'You will regret that bump!', 'My shine! Dropped like dirt!'], ['Hey, my shiny thing fell!', 'Cheap shot! Wait till next!', 'Ow! That was my gold!', 'Whoops, dropped the prize!', 'Come back with my glory!']],
  hide: [['I am just a normal vegetable.', 'Nothing here. Only art.', 'Do not breathe. Stay majestic.', 'Nobody sees a purple statue.', 'Quiet! You will spoil this!'], ['Totally just a plain rock.', 'Shh. Pretend we are dirt.', 'Nobody looks at bargain potatoes.', 'I am invisible. Very still.', 'Do not sneeze, do not roll.']],
  idle: [['My fans wait. Move along!', 'Are we growing roots here?', 'Even the butter melts faster.', 'I refuse to age indoors.', 'Shall I narrate your nap?'], ['Hello? Anybody inside that potato?', 'Wake up, the giant waits!', 'Can I roll into you?', 'Boring! Let us break something!', 'Take a nap after escaping!']],
  betray: [['Betrayed! For a cheap sticker!', 'How dare you throw royalty!', 'You monster! Enjoy your prize!', 'Our bond is officially mashed!', 'I shall never forgive this!'], ['Hey! You threw me away!', 'Cold! Even for a purple!', 'Oh, it is war now!', 'Used me like a ball!', 'Fine! Wait till next room!']]
}

/** What he mutters. Only the TV shows it. */
export const MUTTER: Record<'calm' | 'curious' | 'angry' | 'weep' | 'ouch', string[]> = {
  calm: ['Soft butter, soft hands, pure silk.', 'You can do it, little whisk.', 'Table four deserves clouds of mash.', 'Breathe in the cream. Stay steady.', 'Gentle heat, my dear copper pot.', 'One perfect spoonful changes a life.'],
  curious: ['Did that potato just blink?', 'Wait. Who moved my salt?', 'Strange sound behind the mug.', 'Why is that peel rolling?', 'Hmm. Was that bowl empty?'],
  angry: ['Stop running! You are dinner!', 'Get back into the pot!', 'My soufflé! You ruined everything!', 'Table four will judge me!', 'No potato escapes my masher!'],
  weep: ['Oh no, this shallot is bruised.', 'My poor butter is too warm.', 'Why must cooking hurt so much?', 'Even the onions are crying today.'],
  ouch: ['Ah! Another stray chive! Every time!', 'Ow! Hot pan! My artist hands!', 'My toe! Curse that heavy stool!', 'Oof! My pride and my knee!']
}

/** For who got the sticker out of each room, and for who didn't */
export const RESULT: Pair[] = [
  ['Grade A certified. Try not to let the gold go to your head.', 'They stole the sticker, so naturally you’re throwing them at the pepper mill next.'],
  ['Clean getaway! You kept the gold dry above the suds.', 'Soaked and stickerless, yet still too stubborn to sink.'],
  ['Hot prize won! You escaped through steam and flour.', 'Covered in flour and empty-handed, ready for payback.'],
  ['Champion of the dark! Two pins, one shiny sticker.', 'You lost the duel, yet pushed the exit open together.'],
  ['You gave up the sticker to save your friend. True gold.', 'Frozen stuck, then rescued. You owe your friend a huge one.'],
  ['You toppled the giant together.', 'You toppled the giant together.']
]
export const TITLES = { won: 'Grade\u00A0A mastermind', lost: 'Nearly Grade A', draw: 'Double Grade A' }
export const AWARDS: [count: Count, title: string, about: string, least: number][] = [
  ['freed', 'True rescue', 'freed a friend from the sieve', 1], ['tackles', 'Rude bumper', 'knocked the sticker loose', 1], ['thrown', 'Frequent flyer', 'flew through the air', 2], ['far', 'Strongest arm', 'threw a friend the furthest', 6],
  ['hid', 'Best pebble', 'hid the longest', 120], ['rolled', 'Nonstop roller', 'rolled the furthest', 40], ['caught', 'Sieve regular', 'got caught the most', 1], ['drops', 'Slippery hands', 'dropped the sticker', 1]
]
/** One award each, and never the same one: what you did much more than your friend. */
export function awards(p: Peel) {
  const [a, b] = p.s.counts, taken = new Set<string>()
  return ([[a, b], [b, a]] as const).map(([own, other]) => {
    const best = AWARDS.filter(([count,,, least]) => own[count] >= least && !taken.has(count)).sort((x, y) => own[y[0]] / (other[y[0]] + y[3]) - own[x[0]] / (other[x[0]] + x[3]))[0]
    if (best) taken.add(best[0])
    return best ? { title: best[1], about: best[2] } : { title: 'Calm spud', about: 'stayed out of trouble' }
  })
}
/** Stickers carried out so far. A given-away one counts double: that took a friend. */
export function tally(p: Peel): [number, number] {
  const points: [number, number] = [0, 0]
  p.s.won.forEach((who) => {
    if (who >= 0) points[who as 0 | 1]++
  })
  if (p.s.hero >= 0) points[p.s.hero as 0 | 1] += 2
  return points
}
