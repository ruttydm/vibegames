import type { News, War } from './engine'
import { ALL_ARMS, BOMBS, FACTORY, HEAVY, IDEAS, MASKS, monthName, POWERS, PRESENTS, ROOM, SEASONS, SHELLING, SITES, TANKS, WATER, type Power } from './rules'

/** Everything the game says in words, for the player on `side`, or for a TV. */
export const ARMIES = ['Blue', 'Red'], LEVELS = ['', 'shallow', 'proper', 'deep', 'bunker', 'fortress']

/** A telegram about something that happened, if this player should hear of it. */
export function telegramFor(item: News, side: number): string | undefined {
  const ours = 'side' in item && item.side === side
  switch (item.type) {
    case 'gas': return ours ? undefined : 'Gas! Watch the flag to see where it goes.'
    case 'truce': return 'Christmas Eve. Suddenly nobody is shooting. Is that a sleigh?'
    case 'presents': return ours ? `Merry Christmas! In the sacks: ${PRESENTS[item.gift]}.` : undefined
    case 'naughty': return ours ? 'You shot at Christmas. No presents, and your men are ashamed.' : 'They shot at Christmas! No presents for them.'
    case 'took': return ours ? 'We have their trench. It still faces the wrong way, so expect them back.' : 'They took our front trench. Hit back now, before they turn it around!'
    case 'idea': {
      const { name, about } = IDEAS[item.id]!
      return ours ? `${name}. ${about}` : `They have something new: ${name.toLowerCase()}.`
    }
    case 'digging': return ours ? undefined : 'There is digging under our front trench. Send sappers to find it, or fall back before it blows.'
    case 'found': return ours ? 'Our sappers found their tunnel.' : 'They found our tunnel.'
    case 'shaky': return ours ? 'Your men are losing heart and shoot badly. Taking a trench helps.' : 'Their men are losing heart. Now is the time to push.'
    case 'wrecked': return `${ours ? 'They flattened our' : 'We flattened their'} ${SITES[item.kind]!.name.toLowerCase()}.`
    case 'biggun': return ours ? undefined : 'Their railway gun fires at our town.'
    case 'airship': return ours ? undefined : 'An airship is coming over. Shoot at it, it is full of gas!'
    case 'burning': return ours ? 'Our airship is on fire!' : 'We shot down their airship!'
  }
}

/** What the papers say every January, and a hint when it helps. The first part keeps it from being said twice. */
export function paper(w: War, team: number): [string, string] | undefined {
  const side = w.players[team]!.side, player = w.players[team]!, year = Math.floor((w.month() + 7) / 12), years: Record<number, string> = {
    1: 'January 1915. It was not over by Christmas.',
    2: 'January 1916. Both sides plan one big push that will surely end it.',
    3: 'January 1917. The line has hardly moved. It takes something new to break it.',
    4: 'January 1918. Everyone is tired. Whoever built the most behind the front has the longest breath.',
    5: 'January 1919. This should have been over by now.',
    6: 'January 1920. Somebody asks what it was about again.',
    7: 'January 1921. Tanks, planes, shells and men in one plan: that is how bunkers fall.'
  }
  if (w.tick < 60) return ['start', 'August 1914. It will be over by Christmas! Dig ahead first: whoever gets to the middle keeps it.']
  if ((w.month() + 7) % 12 === 0 && years[year]) return [String(year), years[year]]
  if (w.tick > 180 && w.count(team) < Math.min(7, w.share(side) / 3) && player.money > 40) return ['men', 'Train riflemen. A trench without men is a ditch.']
  if (w.month() === 2 && !w.steps(side, FACTORY)) return ['town', 'This will take longer than they said. Open Build and put a factory behind the front.']
  if (w.month() === 3 && w.canInvent(side, 1)) return ['ideas', 'Open Ideas. Machine guns and wire will keep them out.']
  if (w.month() === 7) return ['push', 'To attack: fire a barrage at their trench, then blow the whistle while their heads are down.']
  if (w.month() === 12 && w.steps(side, FACTORY) < 4) return ['more', 'Keep building, but not only factories: each next one costs more and adds less. Barracks bring bigger armies.']
  // What pulls the front back to the middle, and what ends that
  if (!w.knows(0, ALL_ARMS) && !w.knows(1, ALL_ARMS)) {
    if (w.ahead(side) <= -2) return ['home', 'They are getting close, so men from home come to help, for 45 supplies a squad. The closer to home they push us, the harder we fight.']
    if (w.ahead(side) >= 2) return ['far', 'The closer we get to their home, the harder they fight. Dig in and build before you push on.']
  } else if (w.knows(side, ALL_ARMS) && w.ahead(side) >= 1) return ['run', 'Now it breaks! Every trench we take makes the next attack stronger. Keep going.']
  else if (w.knows(1 - side, ALL_ARMS) && w.ahead(side) <= -1) return ['last', 'They have everything in one plan, and nobody is left to call up. Hit back before the front starts to run.']
  const month = w.month(), season = SEASONS[w.season()]!
  if (month < 14 && [1, 4, 7, 10, 13].includes(month) && month > 1) return [season.name, `${season.name}. ${season.about}`]
  // You can't have every idea, so say in time which ones to save for.
  for (const [id, text] of [[TANKS, 'Somebody is drawing a machine that drives over trenches'], [ALL_ARMS, 'The staff is working on one plan for tanks, planes, shells and men']] as const) {
    const { from, name } = IDEAS[id]!, cost = w.ideaCost(side, id)
    if (w.knows(side, id) || w.armies[side]!.idea === id) continue
    if (month === from - 4) return [`save${id}`, `${text}. Save for it: ${cost} supplies by ${monthName(from)}.`]
    if (month === from + 1) return [`now${id}`, `${name} can be invented now, for ${cost} supplies. Without it the front will not break.`]
  }
}

/** What is at this place, in one line */
export function describe(w: War, side: number, slot: number) {
  const trench = w.trenches[slot], site = w.sites[slot], own = trench?.side === side, kinds = ['Open ground', 'Mud', 'A wood', 'A village', 'Water'], parts: string[] = []
  if (site) {
    const { name, about } = SITES[site.kind]!
    parts.push(`${site.side === side ? 'Your' : 'Their'} ${name.toLowerCase()}, ${site.level ? `level ${site.level}` : 'going up'}${site.level && site.work ? ', getting bigger' : ''}${site.whole < 65 ? ', damaged' : ''}.${site.side === side ? ` ${about}` : ''}`)
  }
  if (trench) {
    const men = Math.ceil(w.squads.filter(s => s.post === slot && s.side === trench.side && w.inTrench(s)).reduce((sum, s) => sum + s.men, 0))
    const what = slot === w.home(trench.side) ? 'headquarters' : trench.level ? slot === w.front(trench.side) ? 'front trench' : 'trench' : 'digging'
    parts.push([`${own ? 'Your' : 'Their'} ${what}`, trench.level && trench.work ? 'getting deeper' : LEVELS[trench.level], trench.level ? `${men} men` : '', own && trench.level && slot !== w.home(side) ? `room for ${ROOM[trench.level]} squads` : '', trench.wire > 8 ? 'wire' : '', trench.turned < 50 ? 'facing the wrong way' : ''].filter(Boolean).join(', ') + '.')
  }
  if (parts.length) return parts.join(' ')
  const ahead = (slot - w.front(side)) * w.way(side) > 0
  return `${kinds[w.kind[slot]!]}. ${w.hasPlace(side, slot) ? w.canDig(side, slot) ? 'Room for a building or a trench.' : 'Room for a building.' : w.canDig(side, slot) ? 'You can dig here.' : w.kind[slot] === WATER ? 'Nobody can dig here.' : ahead ? 'Too far, or too close to them.' : 'Nothing here.'}`
}

/** Ahead while there is room, then deeper, then a second line. */
export function suggest(w: War, side: number) {
  const front = w.front(side), way = w.way(side), goal = w.front(1 - side)
  if (w.trenches.some(t => t?.side === side && t.work > 0)) return -1
  if (Math.abs(goal - front) > 4) for (let jump = 3; jump > 0; jump--) if (!w.trenches[front + way * jump] && w.canDig(side, front + way * jump)) return front + way * jump
  if (w.canDig(side, front)) return front
  const second = w.behind(side, front)
  if (second >= 0 && Math.abs(front - second) > 2 && w.canDig(side, front - way * 2)) return front - way * 2
  return second >= 0 && w.canDig(side, second) ? second : -1
}

/** Where a big gun or an airship goes when nobody picked a place: their highest building, or their front trench. */
export const prize = (w: War, side: number) => w.sites.reduce((best, site, slot) => site?.side === 1 - side && (best < 0 || site.level > w.sites[best]!.level) ? slot : best, -1)
export const farShot = (power: number) => power === SHELLING || power === BOMBS
/** Why a gun does not fire there */
export function hint(w: War, side: number, power: number, { idea }: Power) {
  if (power === 1 && w.knows(1 - side, MASKS)) return 'They have masks'
  return idea === undefined && !w.knows(side, HEAVY) ? 'Heavy guns make it twice as long' : POWERS[power]!.name
}

/** The story at the end: who, when, and how little the line moved for years. */
export function ending(w: War, side: number, tv: boolean) {
  const { won, story } = w, months = w.month(), years = Math.floor(months / 12), rest = months % 12, at = (month: number) => story[Math.min(month, story.length - 1)]!, middle = (month: number) => (at(month)[0] + at(month)[1]) / 2
  const long = [years && `${years} ${years === 1 ? 'year' : 'years'}`, rest && `${rest} ${rest === 1 ? 'month' : 'months'}`].filter(Boolean).join(' and '), crept = Math.round(Math.abs(middle(28) - middle(5)))
  const flip = !tv && side === 1, last = Math.max(1, story.length), x = (i: number) => Math.round(i / last * 300), y = (slot: number) => Math.round((flip ? w.slots - 1 - slot : slot) / (w.slots - 1) * 100)
  // In steps, one for every month
  const walk = (of: (pair: [number, number]) => number, back = false) => {
    const steps = story.map((pair, i) => [x(i), x(i + 1), y(of(pair))] as const)
    return back ? steps.reverse().map(([a, b, y]) => `L${b} ${y}H${a}`).join('') : steps.map(([a, b, y]) => `L${a} ${y}H${b}`).join('')
  }
  return {
    title: tv ? `${ARMIES[won]} wins` : won === side ? 'All of it is yours' : 'They took all of it',
    text: `${tv ? ARMIES[won] : won === side ? 'You' : 'They'} took the last trench in ${monthName(months)}, after ${long || 'a few weeks'}.${months > 30 ? ` In all of 1915 and 1916 the front moved ${crept ? `${crept} ${crept === 1 ? 'trench' : 'trenches'}` : 'nowhere'}.` : ''}`,
    line: `M0 ${y(at(0)[0])}${walk(([a]) => a)}${walk(([, b]) => b, true)}Z`,
    held: `M0 0${walk(([a, b]) => flip ? b : a)}L300 0Z`,
    years: Array.from({ length: 10 }, (_, i) => ({ x: x(5 + i * 12), year: 1915 + i })).filter(mark => mark.x < 285),
    fell: (flip ? [1, 0] : [0, 1]).map(s => Math.round(w.armies[s]!.fallen))
  }
}
