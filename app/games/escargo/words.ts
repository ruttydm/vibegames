import type { SnailView } from './engine'
import { ITEMS } from './race'

const LINES = {
  crawl: ['{a} crawls on.', '{a} is flat out. So is everything about {a}.', '{a} takes the racing line.', 'Blistering pace from {a}: three metres an hour.', '{a} leaves a mark on this race.'],
  slid: ['{a} slides along on the slime.', 'Slipstream! {a} gains a square.', '{a} found a wet lane.'],
  hop: ['{a} climbs right over somebody’s shell.', 'Rude, but allowed: {a} goes over the top.'],
  ride: ['{a} gets a lift.', 'Public transport for {a}.'],
  fence: ['{a} puts up a fence.', 'A match in the way, with the regards of {a}.', '{a} is doing some gardening.'],
  burn: ['{a} plays with fire. {n} gone.', 'Who gave {a} a light? {n} up in smoke.'],
  hit: ['{a} knocks {b} out of the way.', 'Shell on shell! {b} goes flying.'],
  self: ['{a} gets hit by their own shell. That was the plan.', 'Off the fence and into {a}. Genius, or not.'],
  miss: ['The shell of {a} hits nothing at all.', 'A shell rolls by. {a} looks the other way.'],
  thrush: ['A thrush drops {b} off, a bit further back.', '{b} sees the garden from above. Briefly.']
}
const fill = (key: keyof typeof LINES, beat: number, words: Record<string, string>) => LINES[key][beat % LINES[key].length]!.replace(/\{(\w)\}/g, (_, letter: string) => words[letter]!)

/** One line of commentary, the same on every screen */
export function say({ news, beat, racers }: SnailView) {
  const name = (id: number) => racers.find(racer => racer.id === id)?.name ?? 'A snail', item = (kind: string) => news.find(item => item.kind === kind)
  const box = item('box'), last = news.at(-1)
  if (box?.kind === 'box') return `${name(box.id)} opens a matchbox: ${ITEMS[box.item].name.toLowerCase()}!`
  const user = item('use'), a = user?.kind === 'use' ? name(user.id) : ''
  if (last?.kind === 'crawl') {
    const { id, hop, slid, path } = last
    return fill(hop ? 'hop' : slid ? 'slid' : path.length > 2 ? 'ride' : 'crawl', beat, { a: name(id) })
  }
  if (last?.kind === 'fence') return fill('fence', beat, { a: name(last.id) })
  if (last?.kind === 'burn') return fill('burn', beat, { a, n: last.fences.length === 1 ? 'One fence' : `${last.fences.length} fences` })
  if (last?.kind === 'shell') return fill(last.hit === undefined ? 'miss' : last.hit === last.id ? 'self' : 'hit', beat, { a, b: last.hit === undefined ? '' : name(last.hit) })
  if (last?.kind === 'thrush') return fill('thrush', beat, { b: name(last.id) })
  if (last?.kind === 'turn') return `${a} blows a fence round.`
  if (last?.kind === 'pass') return `${name(last.id)} is stuck, and waits.`
  if (user?.kind === 'use') return ({ coffee: `${a} has an espresso. Two goes!`, mole: `${a} called in a mole.`, rain: `It’s raining. ${a} ordered it.` } as Record<string, string>)[user.item] ?? ''
  return 'And they’re off. You may want to sit down.'
}
