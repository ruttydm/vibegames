import type { digSfx } from './audio'
import type { Dig, News } from './engine'
import { far } from './math'
import { flies, G, isBoss, P, WRECK, RIDE } from './rules'

type Sound = keyof typeof digSfx
const GUN: Record<number, Sound> = {
  [G.handgun!]: 'digin.handgun', [G.tommy!]: 'digin.tommy', [G.shotgun!]: 'digin.shotgun', [G.rifle!]: 'digin.rifle', [G.elephant!]: 'digin.elephant', [G.nails!]: 'digin.nails',
  [G.crossbow!]: 'digin.bow', [G.thumper!]: 'digin.pop', [G.bees!]: 'digin.buzz', [G.records!]: 'digin.record', [G.harpoon!]: 'digin.hook'
}
const TURRET: Record<number, Sound> = { [P.nest!]: 'digin.rifle', [P.crank!]: 'digin.tommy', [P.hosegun!]: 'digin.spray', [P.coil!]: 'digin.zap', [P.flame!]: 'digin.flames', [P.net!]: 'digin.swing', [P.search!]: 'digin.light' }
/** What sounds the same as its name in the news, and what goes by another one. Anything else is silent. */
const PLAIN: Record<string, Sound> = {
  swing: 'digin.swing', flames: 'digin.flames', spray: 'digin.spray', zap: 'digin.zap', spark: 'digin.zap', hook: 'digin.hook', net: 'digin.swing', charge: 'digin.zap', pop: 'digin.pop', buzz: 'digin.buzz', clack: 'digin.clack',
  bite: 'digin.bite', chew: 'digin.chew', broke: 'digin.broke', boom: 'digin.boom', smash: 'digin.smash', splat: 'digin.splat', freeze: 'digin.freeze', steam: 'digin.steam', splash: 'digin.splash', light: 'digin.light',
  built: 'digin.built', plan: 'digin.plan', down: 'digin.down', tooth: 'digin.tooth', goods: 'digin.goods', crate: 'digin.crate', bury: 'digin.spade', fall: 'digin.fall', up: 'digin.up', scream: 'digin.scream', organ: 'digin.organ', speech: 'digin.speech',
  alarm: 'digin.alarm', cans: 'digin.cans', rake: 'digin.rake', jaws: 'digin.snap', trapdoor: 'digin.snap', spring: 'digin.spring', log: 'digin.log', lob: 'digin.lob', toss: 'digin.swing', milk: 'digin.swing', bark: 'digin.bark', crow: 'digin.crow',
  burrow: 'digin.spade', mound: 'digin.spade', plank: 'digin.hammer', mend: 'digin.hammer', tumble: 'digin.hit', thud: 'digin.hit', hatch: 'digin.snap', puff: 'digin.steam', word: 'digin.smash', taxed: 'digin.crate', tax: 'digin.down', lampout: 'digin.down', nurse: 'digin.groan'
}
/** Everybody hears these, wherever they are. */
const WIDE: Record<string, Sound> = { dusk: 'digin.dusk', dawn: 'digin.dawn', closed: 'digin.closed', fuse: 'digin.fuse', pinched: 'digin.down', level: 'digin.level', won: 'digin.won', lost: 'digin.lost', boss: 'digin.roar', landlord: 'digin.roar', bossdown: 'digin.smash' }

/** What this piece of news sounds like for `me`, or for everybody on a TV. Nothing when it is too far away. */
export function noise(game: Dig, me: number, [what, ...n]: News): Sound | undefined {
  if (WIDE[what]) return WIDE[what]
  const shot = what === 'shot', x = n[shot ? 1 : 0] ?? 0, y = n[shot ? 2 : 1] ?? 0, who = what === 'shot' ? n[5] : what === 'sent' ? n[3] : -1
  const close = Math.min(...game.crew.map((c, i) => me < 0 || i === me ? far(c.x - x, c.y - y) : 99)), a = n[2] ?? 0
  if (close > (what === 'boom' ? 30 : 15)) return
  // Friends are softer: only now and then, when they stand next to you.
  if ((shot || what === 'sent') && me >= 0 && who! >= 0 && who !== me && Math.random() < 0.55) return
  switch (what) {
    case 'shot': return GUN[n[0]!]
    case 'sent': return GUN[a]
    // What rattles on by itself is only heard half the time.
    case 'turret': return (a === P.crank || a === P.flame || a === P.hosegun) && Math.random() < 0.5 ? undefined : TURRET[a]
    case 'work': return a === P.ditch || a === P.fill || a === P.bank || a === P.bags ? 'digin.spade' : 'digin.hammer'
    case 'chop': return a === WRECK || a === RIDE ? 'digin.clack' : 'digin.chop'
    case 'chose': return (n[2] ?? 0) === 4 ? 'digin.gold' : 'digin.chose'
    case 'hit': return Math.random() < 0.5 ? 'digin.hit' : undefined
    case 'die': return isBoss(a) ? 'digin.roar' : flies(a) ? 'digin.crow' : 'digin.die'
    case 'rise': return flies(a) ? undefined : 'digin.rise'
    default: return PLAIN[what]
  }
}
/** Somewhere out there, somebody always groans. */
export const groans = (game: Dig, me: number) => game.dead.some(z => !z.under && !z.asleep && !flies(z.k) && game.crew.some((c, i) => (me < 0 || i === me) && far(c.x - z.x, c.y - z.y) < 13))
