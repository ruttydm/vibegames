import { between, choices, near, pick, shuffled, sign, upTo, type Option, type Random } from './figures'
import type { Draft, Level } from './question'

/** A series with its rule. The last term is the question. */
type Series = [terms: number[], rule: string]
const grow = (start: number, n: number, next: (last: number, i: number, all: number[]) => number) => {
  const all = [start]
  while (all.length < n) all.push(next(all.at(-1)!, all.length - 1, all))
  return all
}
const SERIES: Record<Level, ((random: Random) => Series)[]> = {
  1: [
    (r) => { const d = between(r, 3, 9); return [grow(between(r, 1, 12), 6, n => n + d), `Add ${d} each time.`] },
    (r) => { const d = between(r, 3, 8); return [grow(between(r, 52, 80), 6, n => n - d), `Take away ${d} each time.`] },
    (r) => [grow(between(r, 2, 5), 6, n => n * 2), 'Each number is twice the one before it.']
  ],
  2: [
    (r) => { const a = between(r, 5, 9), b = between(r, 1, 3); return [grow(between(r, 2, 12), 7, (n, i) => i % 2 ? n - b : n + a), `Add ${a}, take away ${b}, and so on.`] },
    (r) => { const d = between(r, 1, 3); return [grow(between(r, 1, 9), 6, (n, i) => n + d + i), `The steps grow: ${[0, 1, 2, 3, 4].map(i => '+' + (d + i)).join(', ')}.`] },
    (r) => { const k = between(r, 1, 2); return [grow(between(r, 2, 4), 6, n => n * 2 + k), `Double it and add ${k}.`] },
    (r) => { const k = between(r, 1, 4), from = between(r, 1, 3); return [Array.from({ length: 6 }, (_, i) => (from + i) ** 2 + k), `Square numbers plus ${k}: ${from} × ${from} + ${k}, ${from + 1} × ${from + 1} + ${k}, and so on.`] },
    (r) => { const a = between(r, 1, 4), b = a + between(r, 1, 4); return [grow(a, 7, (n, i, all) => i ? n + all[i - 1]! : b), 'Each number is the sum of the two before it.'] }
  ],
  3: [
    (r) => { const a = between(r, 2, 9), b = between(r, 20, 40), up = between(r, 3, 6), down = between(r, 2, 5); return [Array.from({ length: 8 }, (_, i) => i % 2 ? b - down * (i - 1) / 2 : a + up * i / 2), `Two series take turns: one goes up by ${up}, the other down by ${down}.`] },
    (r) => { const k = between(r, 1, 3); return [grow(between(r, 2, 4), 6, n => n * 3 - k), `Three times the number, minus ${k}.`] },
    (r) => { const k = between(r, 1, 4); return [grow(between(r, 1, 4), 7, (n, i) => i % 2 ? n + k : n * 2), `Double it, add ${k}, double it, add ${k}.`] },
    (r) => { const k = between(r, 0, 3); return [[1, 2, 3, 4, 5].map(n => n ** 3 + k), `Cube numbers${k ? ` plus ${k}` : ''}: 1, 8, 27, 64, 125.`] },
    (r) => { const d = between(r, 1, 3); return [grow(between(r, 1, 6), 7, (n, i) => n + d + i * (i + 1) / 2), 'Look at the steps, then at the steps between the steps: those grow by one each time.'] }
  ]
}
function series(random: Random, level: Level): Draft {
  const [all, rule] = pick(random, SERIES[level])(random)
  const right = all.at(-1)!, last = all.at(-2)!, before = all.at(-3)!
  return {
    ask: 'Which number comes next?',
    figure: { kind: 'series', terms: [...all.slice(0, -1).map(String), null] },
    ...near(random, right, [last + last - before, right + (last - before), last + 1, right + 10, right - 10]),
    why: rule
  }
}

function sums(random: Random, level: Level): Draft {
  const looks = shuffled(random, [['circle', 0], ['square', 1], ['triangle', 2], ['star', 3]] as const)
  const [A, B, C] = looks.map(([shape, ink]) => [sign(shape, ink, 36)]) as [Option, Option, Option]
  const values = shuffled(random, [2, 3, 4, 5, 6, 7, 8, 9])
  const [a, b, c] = values as [number, number, number]
  if (level === 1) {
    return {
      ask: 'Every sign is a number. What is the last sum?',
      figure: { kind: 'sums', rows: [[A, '+', A, '=', String(a + a)], [A, '+', B, '=', String(a + b)], [B, '+', B, '+', A, '=', '?']] },
      ...near(random, b + b + a, [a + a + b, a + b, b + b]),
      why: `The signs are ${a} and ${b}, so ${b} + ${b} + ${a} = ${b + b + a}.`
    }
  }
  if (level === 2) {
    return {
      ask: 'Every sign is a number. Mind the order of the last sum.',
      figure: { kind: 'sums', rows: [[A, '+', A, '+', A, '=', String(3 * a)], [A, '+', B, '+', B, '=', String(a + 2 * b)], [B, '+', C, '=', String(b + c)], [A, '+', B, '×', C, '=', '?']] },
      ...near(random, a + b * c, [(a + b) * c, a + b + c, a * b + c]),
      why: `The signs are ${a}, ${b} and ${c}. Multiply first: ${a} + ${b} × ${c} = ${a + b * c}.`
    }
  }
  return {
    ask: 'Every sign is a number. What is the last sum?',
    figure: { kind: 'sums', rows: [[A, '+', B, '=', String(a + b)], [B, '+', C, '=', String(b + c)], [A, '+', C, '=', String(a + c)], [A, '+', B, '+', C, '=', '?']] },
    ...near(random, a + b + c, [a + b + c + a, 2 * (a + b + c), a + b]),
    why: `The three sums hold every sign twice: ${a + b} + ${b + c} + ${a + c} = ${2 * (a + b + c)}. Half of that is ${a + b + c}.`
  }
}

function bricks(random: Random, level: Level): Draft {
  const text = (...row: (number | null | '')[]) => row.map(n => typeof n === 'number' ? String(n) : n)
  const [a, b, c, d] = [0, 0, 0, 0].map(() => between(random, 2, 9)) as [number, number, number, number]
  if (level === 1) {
    const top = a + 2 * b + c
    return { ask: 'Every brick is the sum of the two below it. What is on top?', figure: { kind: 'bricks', rows: [text(null), text('', ''), text(a, b, c)] }, ...near(random, top, [a + b + c, top + b]), why: `${a} + ${b} = ${a + b} and ${b} + ${c} = ${b + c}. Together that makes ${top}.` }
  }
  if (level === 2) {
    const top = a + 2 * b + c
    return { ask: 'Every brick is the sum of the two below it. Which number is missing?', figure: { kind: 'bricks', rows: [text(top), text('', ''), text(a, null, c)] }, ...near(random, b, [top - a - c, a + c]), why: `The middle brick counts twice: ${top} − ${a} − ${c} = ${2 * b}. Half of that is ${b}.` }
  }
  const left = a + 2 * b + c, right = b + 2 * c + d
  return { ask: 'Every brick is the sum of the two below it. Which number is missing?', figure: { kind: 'bricks', rows: [text(''), text(left, right), text(a + b, '', ''), text('', b, '', null)] }, ...near(random, d, [right - b, left - a - b, c]), why: `From the left: ${left} − ${a + b} = ${b + c}, so the third brick is ${c}. Then ${right} − ${b + c} = ${c + d}, and ${c + d} − ${c} = ${d}.` }
}

/** Questions that want you to answer too fast */
const TEASERS: [level: Level, ask: string, right: string, wrong: string[], why: string][] = [
  [2, 'A bat and a ball cost 1.10 together. The bat costs 1.00 more than the ball. What does the ball cost?', '0.05', ['0.10', '0.15', '1.00'], 'The bat is 1.05 and the ball 0.05. With a ball of 0.10 the bat would cost 1.10 on its own.'],
  [2, 'Five machines make five toys in five minutes. How long do 100 machines need for 100 toys?', '5 minutes', ['100 minutes', '20 minutes', '1 minute'], 'Each machine makes one toy in five minutes, however many there are.'],
  [1, 'The water lilies on a pond double every day. On day 48 the pond is full. When was it half full?', 'Day 47', ['Day 24', 'Day 46', 'Day 36'], 'They double every day, so the day before it was half.'],
  [1, 'You are in a race and overtake the runner in second place. What place are you in?', 'Second', ['First', 'Third', 'Last'], 'You take the place of the runner you passed.'],
  [1, 'A farmer has 17 sheep. All but 9 run away. How many are left?', '9', ['8', '17', '26'], 'All but nine ran away, so nine stayed.'],
  [2, 'You get three pills and take one every half hour. How long do they last?', '1 hour', ['1½ hours', '2 hours', 'Half an hour'], 'You take the first one right away, the second after half an hour and the last after one hour.'],
  [2, 'A snail climbs out of a 10 metre well. It climbs 3 metres a day and slides back 2 every night. On which day is it out?', 'Day 8', ['Day 10', 'Day 7', 'Day 9'], 'After seven nights it is at 7 metres. On day 8 it climbs the last 3.'],
  [2, 'Six people all shake hands with each other once. How many handshakes is that?', '15', ['30', '36', '12'], '5 + 4 + 3 + 2 + 1 = 15. Each handshake has two people, so don’t count it twice.'],
  [1, 'How many cuts do you need to cut a rope into six pieces?', '5', ['6', '7', '3'], 'Each cut adds one piece, and you start with one.'],
  [3, 'A clock takes 5 seconds to strike six. How long does it take to strike twelve?', '11 seconds', ['10 seconds', '12 seconds', '6 seconds'], 'Six strikes have five gaps of one second. Twelve strikes have eleven.'],
  [1, 'Tom is 4 and his sister is half his age. How old is she when Tom is 40?', '38', ['20', '36', '42'], 'She is two years younger, and she stays two years younger.'],
  [3, 'You cut a pizza with three straight cuts. What is the largest number of pieces?', '7', ['6', '8', '5'], 'When each cut crosses all the earlier ones, you get 2, 4 and then 7 pieces.'],
  [2, 'A coat of 100 gets 20% dearer, and then 20% cheaper. What does it cost now?', '96', ['100', '104', '98'], '100 becomes 120, and 20% of 120 is 24. That leaves 96.'],
  [3, 'You write down every number from 1 to 100. How many times do you write a 9?', '20', ['10', '11', '19'], 'Ten at the end (9, 19, … 99) and ten at the front (90 to 99). 99 has two.'],
  [3, 'Three cats catch three mice in three minutes. How many cats catch 100 mice in 100 minutes?', '3', ['100', '33', '34'], 'Three cats catch one mouse a minute together. In 100 minutes that is 100 mice.'],
  [3, 'You drive there at 30 km an hour and back at 60. What was your average speed?', '40', ['45', '50', '42'], 'You spend twice as long on the slow half. For 60 km each way: 120 km in 3 hours is 40.'],
  [2, 'A brick weighs 1 kilo plus half a brick. What does the brick weigh?', '2 kilos', ['1½ kilos', '1 kilo', '3 kilos'], 'If half the brick is 1 kilo, the whole brick is 2.'],
  [2, 'There are ten black and ten white socks in a dark drawer. How many must you take to be sure of a pair?', '3', ['11', '2', '10'], 'With three socks and two colours, two of them must match.']
]
function teaser(random: Random, level: Level): Draft {
  const [, ask, right, wrong, why] = pick(random, TEASERS.filter(([its]) => its === level))
  return { ask, ...choices(random, right, wrong, 4), why, key: ask }
}

export function numbers(random: Random, level: Level): Draft {
  const kinds = [series, series, sums, bricks, teaser]
  return kinds[upTo(random, kinds.length)]!(random, level)
}
export { SERIES, TEASERS }
