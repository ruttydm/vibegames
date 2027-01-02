/** What the solver makes of a heist, and of the same heist without its clock and without holding on. bun scripts/sleep-lab/check.ts [number] */
import { copy, HOLD, opening, step, won } from '../../app/games/sleeponit/engine'
import { HEISTS } from '../../app/games/sleeponit/heists'
import { ANY, solve } from '../../app/games/sleeponit/solver'

const only = Number(process.argv[2] ?? 0), NAMES = 'wait north east south west sleep hold'.split(' ')
HEISTS.forEach(({ name, level, target }, i) => {
  if (only && only !== i + 1) return
  const t = performance.now(), limit = 5e6, found = solve(level, undefined, { limit })
  if (!found) return console.log(i + 1, name, found === null ? 'cannot be done' : 'gave up')
  const s = copy(opening(level))
  for (const pair of found.moves) step(level, s, pair)
  const other = (banned: number) => {
    const answer = solve(level, undefined, { limit, banned: [banned] })
    return answer ? answer.rounds : answer === null ? 'impossible' : 'gave up'
  }
  console.log(`${i + 1} ${name}: ${found.rounds} rounds (target ${target}), plays back ${won(level, s)}, without hold ${other(HOLD)}, without clock ${level.clock ? other(ANY) : '-'}, ${found.looked} states, ${Math.round(performance.now() - t)} ms`)
  console.log('  ' + [0, 1].map(who => found.moves.map(pair => pair[who]!).filter(a => a).map(a => NAMES[a] ?? `clock ${NAMES[1 + Math.floor((a - 7) / 5)]} in ${(a - 7) % 5 + 1}`).join(', ')).join('\n  '))
})
