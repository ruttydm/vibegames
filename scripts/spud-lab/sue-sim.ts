/**
 * Move Fast, Sue People: computers play whole years against each other.
 * bun scripts/spud-lab/sue-sim.ts [matches] [level]v[level], where 0 is the Intern and 2 the Shark
 */
import { Brain } from '../../app/games/suepeople/bot'
import { Startups, type Who } from '../../app/games/suepeople/engine'

const matches = Number(process.argv[2] ?? 10), levels = (process.argv[3] ?? '1v1').split('v').map(Number) as [number, number]
const dice = (seed: number) => () => {
  seed = (seed + 0x6D2B79F5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
}
const BOTH: readonly Who[] = [0, 1]
let wins = 0, flips = 0, minutes = 0, apart = 0
const ends: Record<string, number> = {}, deeds: Record<string, number> = {}, income: number[] = [], cash: number[] = []
for (let i = 0; i < matches; i++) {
  const random = dice(i * 7 + 1), game = new Startups('SUE-TEST', false, false, random), start = 1e9
  let now = start, month = 0, ahead: Who | undefined
  game.add('Ann')
  game.add('Bo')
  game.command(0, true, { start: true }, now)
  for (const who of BOTH) Object.assign(game.firms[who], { brain: new Brain(game, who, levels[who], random), think: 500 })
  while (game.view.phase !== 'final') {
    game.tick(now = Math.max(now + 1, game.wake() + 1))
    if (game.view.month === month || game.view.phase !== 'month') continue
    month = game.view.month
    for (const who of BOTH) {
      income[month] = (income[month] ?? 0) + game.income(who) / 2 / matches
      cash[month] = (cash[month] ?? 0) + game.cashNow(who) / 2 / matches
    }
    const first: Who = game.value(0) > game.value(1) ? 0 : 1
    if (ahead !== undefined && first !== ahead) flips++
    ahead = first
  }
  const { winner, why, money, stats } = game.view.result!, [less, more] = money.map(({ value }) => value).sort((a, b) => a - b) as [number, number]
  if (winner === 0) wins++
  ends[why] = (ends[why] ?? 0) + 1
  minutes += (now - start) / 60000
  apart += more / Math.max(1, less)
  for (const one of stats) for (const [deed, times] of Object.entries(one)) deeds[deed] = (deeds[deed] ?? 0) + times / 2 / matches
}
const row = (numbers: number[]) => numbers.slice(1).map(x => `${Math.round(x / 1000)}k`).join(' ')
console.log(`${levels.join(' against ')}: the first one wins ${wins} of ${matches}, the lead changes ${(flips / matches).toFixed(1)} times, ${(minutes / matches).toFixed(1)} minutes, the winner is worth ${(apart / matches).toFixed(2)} times as much`)
console.log('Ends', ends, 'Per company', Object.fromEntries(Object.entries(deeds).map(([deed, times]) => [deed, +times.toFixed(1)])))
console.log(`Income per month  ${row(income)}\nIn the bank       ${row(cash)}`)
