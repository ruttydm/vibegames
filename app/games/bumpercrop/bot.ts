import { copy, launch, step, type Field } from './field'

/** Shots the computer thinks through, how far its hand slips, and how long it dawdles, in milliseconds */
export const LEVELS = [
  { name: 'Full', about: 'takes its time and misses a lot', tries: 3, slip: 0.16, dawdle: [2600, 4800] },
  { name: 'Peckish', about: 'a fair match', tries: 10, slip: 0.05, dawdle: [1500, 3200] },
  { name: 'Starving', about: 'quick, and it sees you coming', tries: 20, slip: 0.012, dawdle: [700, 1700] }
] as const

/** How far ahead it looks, in steps: three seconds, when most of a shot is over */
const AHEAD = 360

/** A shot for `who`. It tries some out in its head, and counts on the rival's arrow when that is set: everybody can see it. */
export function think(field: Field, who: 0 | 1, rival: readonly [number, number] | undefined, level: number, random: () => number): [number, number] {
  const { tries, slip } = LEVELS[level]!, me = field.balls[who]!, goals = [...field.fruit, ...field.bumpers.filter(({ prize }) => prize)]
  let best: [number, number] = [-300, 0], most = -Infinity
  for (let i = 0; i < tries; i++) {
    const goal = random() < 0.75 ? goals[Math.floor(random() * goals.length)] : undefined
    const angle = (goal ? Math.atan2(goal.y - me.y, goal.x - me.x) : random() * Math.PI * 2) + (random() - 0.5) * (goal ? 0.25 : 0), pull = 180 + random() * 320
    const shot: [number, number] = [Math.cos(angle) * pull, Math.sin(angle) * pull], ahead = copy(field)
    launch(ahead.balls[who]!, shot)
    if (rival) launch(ahead.balls[1 - who]!, rival)
    for (let n = 0; n < AHEAD && ahead.last === undefined; n++) step(ahead)
    const gain = (side: number) => ahead.balls[side]!.pile.length - field.balls[side]!.pile.length
    // A rosette on top is worth a little more: nobody can knock it off.
    const worth = gain(who) - gain(1 - who) * 0.8 + (ahead.balls[who]!.pile.at(-1) === 'rosette' ? 0.4 : 0) + random() * 0.1
    if (worth > most) [most, best] = [worth, shot]
  }
  const off = (random() + random() - 1) * slip * 2, [x, y] = best
  return [Math.round(x * Math.cos(off) - y * Math.sin(off)), Math.round(x * Math.sin(off) + y * Math.cos(off))]
}
