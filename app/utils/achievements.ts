/** Achievements: what you can do once and keep. They give no sticks. The server decides, and the browser does the same for a guest. */
import type { Play } from './levels'

/** What somebody did in one game, all plays together */
export interface Tally {
  plays: number
  /** Played to the end */
  finished: number
  won: number
  lost: number
  /** Won public matches */
  open: number
  /** All seconds, and those of the longest play */
  seconds: number
  longest: number
  best?: number
  /** The most real people in a play that they finished, and in one that they won */
  people: number
  beaten: number
  /** What the game itself saw: see `marks` */
  marks: string[]
}
/** Everything somebody played. Every achievement is counted from this, so the order of the plays doesn't matter. */
export interface Past {
  games: Record<string, Tally>
  /** Different days with a play */
  days: number
  /** The most different games in one day */
  busiest: number
}

export interface Achievement {
  id: string
  name: string
  /** What to do for it. It reads well before and after you did it. */
  how: string
  /** It belongs to this game, and wears its label. */
  game?: string
  /** How many it takes, and how many they have */
  goal?: number
  have?: (past: Past) => number
  /** Words that the game says with `usePlays().mark()` when they happen. They count once each, over all plays. */
  marks?: string[]
  /** It doesn't come from a play: whoever brings it calls `award()` on the server. */
  given?: boolean
}

const sum = (past: Past, of: (record: Tally) => number) => Object.values(past.games).reduce((all, record) => all + of(record), 0)
const most = (past: Past, of: (record: Tally) => number) => Math.max(0, ...Object.values(past.games).map(of))
const one = (yes: boolean | undefined) => yes ? 1 : 0
const WORLDS = ['moon', 'mars', 'mercury', 'europa', 'titan', 'ganymede', 'enceladus', 'ceres', 'pluto']
const LANDS = ['steppe', 'beach', 'boreal', 'jungle', 'dark', 'desert', 'tundra', 'arena']
const HOUR = 3600
/** For "Down to crumbs" */
const CRUMBS = 5000

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first', name: 'First strike', how: 'Play a game to the end.', have: past => one(sum(past, game => game.finished) > 0) },
  { id: 'ten', name: 'Well stocked', how: 'Play ten different games.', goal: 10, have: past => Object.keys(past.games).length },
  { id: 'five', name: 'Chain reaction', how: 'Play five different games in one day.', goal: 5, have: past => past.busiest },
  { id: 'days', name: 'Pilot light', how: 'Play on ten different days.', goal: 10, have: past => past.days },
  { id: 'long', name: 'Slow burner', how: 'Play one game for over an hour.', have: past => one(most(past, game => game.longest) >= HOUR) },
  { id: 'company', name: 'Good company', how: 'Finish a game with four real people.', goal: 4, have: past => most(past, game => game.people) },
  { id: 'crowd', name: 'Campfire', how: 'Finish a game with eight real people.', goal: 8, have: past => most(past, game => game.people) },
  { id: 'damp', name: 'Damp match', how: 'Lose ten games, and carry on.', goal: 10, have: past => sum(past, game => game.lost) },
  { id: 'top', name: 'Top match', how: 'Win a public match.', have: past => one(sum(past, game => game.open) > 0) },
  // As many as the site has
  { id: 'shelf', name: 'The whole shelf', how: 'Play every game on the site.', goal: Infinity, have: past => Object.keys(past.games).length },

  { id: 'snake.long', game: 'snake', name: 'Long lunch', how: 'Snake: grow to 40 long.', marks: ['long'] },
  { id: 'lunar.worlds', game: 'lunar', name: 'Soft touch', how: 'Lunar: land on all nine worlds.', goal: WORLDS.length, marks: WORLDS },
  { id: 'poker.seventwo', game: 'poker', name: 'Seven-deuce', how: 'Poker: win a hand of hold’em with a seven and a two.', marks: ['seventwo'] },
  { id: 'asteroids.crumbs', game: 'asteroids', name: 'Down to crumbs', how: `Asteroids: score ${CRUMBS.toLocaleString('en')} in one game.`, have: ({ games }) => one((games.asteroids?.best ?? 0) >= CRUMBS) },
  { id: 'antcolony.hill', game: 'antcolony', name: 'Busy hill', how: 'Ant Colony: look after one colony for half an hour.', have: ({ games }) => one((games.antcolony?.longest ?? 0) >= HOUR / 2) },
  { id: 'overthetop.home', game: 'overthetop', name: 'Home at last', how: 'Over the Top: win the war.', have: ({ games }) => one(!!games.overthetop?.won) },
  { id: 'digin.landlord', game: 'digin', name: 'Evicted', how: 'Dig In: close the last grave and beat the Landlord.', have: ({ games }) => one(!!games.digin?.won) },
  { id: 'auralis.lands', game: 'auralis', name: 'The long way', how: 'Auralis: set foot in every land beyond Hearthmere.', goal: LANDS.length, marks: LANDS },
  { id: 'whatgoesaround.orbit', game: 'whatgoesaround', name: 'Full orbit', how: 'What Goes Around: hold every world.', have: ({ games }) => one(!!games.whatgoesaround?.won) },
  { id: 'wingit.chick', game: 'wingit', name: 'Empty nest', how: 'Wing It: raise a chick until it flies off.', marks: ['flown'] },
  { id: 'escargo.cup', game: 'escargo', name: 'Slow and steady', how: 'Escargo!: win the cup.', have: ({ games }) => one(!!games.escargo?.won) },
  { id: 'bumpercrop.feast', game: 'bumpercrop', name: 'Eyes and belly', how: 'Bumper Crop: get eight points out of one shot.', marks: ['feast'] },
  { id: 'mindthestep.five', game: 'mindthestep', name: 'Mind the rest too', how: 'Mind the Step: catch a burglar in a chain of five.', marks: ['five'] },
  { id: 'brightspark.people', game: 'brightspark', name: 'Brightest here', how: 'Bright Spark: win against real people.', have: ({ games }) => one((games.brightspark?.beaten ?? 0) > 1) },
  { id: 'whereonearth.lap', game: 'whereonearth', name: 'Home by dinner', how: 'Where on Earth: get all the way around the world on your own.', marks: ['lap'] },
  { id: 'treadlightly.people', game: 'treadlightly', name: 'Not a creak', how: 'Tread Lightly: win against a real person.', have: ({ games }) => one((games.treadlightly?.beaten ?? 0) > 1) },

  { id: 'liquidwar.six', game: 'liquidwar', name: 'Every last drop', how: 'Liquid War: win against five armies or more.', marks: ['six'] },
  { id: 'waterloo.french', game: 'waterloo', name: 'History, revised', how: 'Waterloo: win the battle with the French.', marks: ['french'] },
  { id: 'mudcrowns.crown', game: 'mudcrowns', name: 'Crown of mud', how: 'Mud & Crowns: take the last enemy hall.', have: ({ games }) => one(!!games.mudcrowns?.won) },
  { id: 'promptwars.words', game: 'promptwars', name: 'Well put', how: 'Prompt Wars: win a war with nothing but words.', have: ({ games }) => one(!!games.promptwars?.won) },
  { id: 'auldlangsea.midnight', game: 'auldlangsea', name: 'Rich by midnight', how: 'Auld Lang Sea: be the richest captain at midnight.', have: ({ games }) => one(!!games.auldlangsea?.won) },
  { id: 'gutfeeling.people', game: 'gutfeeling', name: 'Trust your gut', how: 'Gut Feeling: win against real people.', have: ({ games }) => one((games.gutfeeling?.beaten ?? 0) > 1) },
  { id: 'onemorerule.eight', game: 'onemorerule', name: 'The small print', how: 'One More Rule: keep your king until eight rules apply.', marks: ['eight'] },
  { id: 'notmymess.empty', game: 'notmymess', name: 'Not a sock left', how: 'Not My Mess: hear the bell in an empty room.', marks: ['empty'] },
  { id: 'heavystarch.brother', game: 'heavystarch', name: 'Top potato', how: 'Heavy Starch: win the fight with your brother.', have: ({ games }) => one(!!games.heavystarch?.won) },
  { id: 'deepfurrow.harvester', game: 'deepfurrow', name: 'Bad harvest', how: 'Deep Furrow: sink the harvester.', have: ({ games }) => one(!!games.deepfurrow?.finished) },
  { id: 'peelout.friend', game: 'peelout', name: 'Out of the pan', how: 'Peel Out: get out of the kitchen with a real friend.', have: ({ games }) => one((games.peelout?.people ?? 0) > 1) },
  { id: 'pivot.billion', game: 'pivot', name: 'Actual unicorn', how: 'PIVOT!: play until a startup is worth a billion.', have: ({ games }) => one(!!games.pivot?.finished) },
  { id: 'suepeople.bluff', game: 'suepeople', name: 'Nothing but paper', how: 'Move Fast, Sue People: make them settle while your folder is empty.', marks: ['bluff'] },
  { id: 'evosim.hunter', game: 'evosim', name: 'It grew teeth', how: 'EvoSim: let a hunter evolve from something peaceful.', marks: ['hunter'] },
  { id: 'party.five', game: 'party', name: 'Life of the party', how: 'Midnight Fever: win a party of five people or more.', have: ({ games }) => one((games.party?.beaten ?? 0) >= 5) },

  { id: 'find.first', name: 'Finders keepers', how: 'Find something in a box.', given: true },
  { id: 'picture.first', name: 'Full picture', how: 'Finish a picture.', given: true },
  { id: 'picture.all', name: 'Curator', how: 'Finish every picture.', given: true }
]
const byId = new Map(ACHIEVEMENTS.map(one => [one.id, one]))
export const achievement = (id: string) => byId.get(id)
/** Its picture: the label of its game, or one that `scripts/achievements.mjs` draws. */
export const artOf = ({ id, game }: Achievement) => game ? `/games/${game}/thumbnail.svg` : `/achievements/${id.replace('.', '-')}.svg`
/** The words a game may say */
export const marksOf = (game: string) => ACHIEVEMENTS.flatMap(one => one.game === game ? one.marks ?? [] : [])

/** How far they are: at most the goal. `games` is how many the site has. */
export function progress({ goal = 1, game, marks, have }: Achievement, past: Past, games: number): { have: number; goal: number } {
  const all = goal === Infinity ? games : goal
  const got = marks ? marks.filter(mark => past.games[game!]?.marks.includes(mark)).length : have?.(past) ?? 0
  return { have: Math.min(all, got), goal: all }
}
/** Everything that this past is good for */
export const reached = (past: Past, games: number) => ACHIEVEMENTS.filter((one) => {
  const { have, goal } = progress(one, past, games)
  return have >= goal
}).map(({ id }) => id)

/** The past of a guest, from the plays their browser remembers. The server asks its database the same. */
export function pastOf(plays: (Play & { at: number })[], endless: (game: string) => boolean | undefined): Past {
  const past: Past = { games: {}, days: 0, busiest: 0 }, days = new Map<string, Set<string>>()
  for (const { game, kind, people, seconds, ended, score, marks = [], at } of plays) {
    const day = new Date(at).toDateString(), finished = ended !== 'left' || endless(game), won = ended === 'won'
    days.set(day, (days.get(day) ?? new Set()).add(game))
    const all = past.games[game] ??= { plays: 0, finished: 0, won: 0, lost: 0, open: 0, seconds: 0, longest: 0, people: 0, beaten: 0, marks: [] }
    all.plays++
    all.seconds += seconds
    all.longest = Math.max(all.longest, seconds)
    if (score !== undefined) all.best = Math.max(all.best ?? score, score)
    if (finished) {
      all.finished++
      all.people = Math.max(all.people, people)
    }
    if (won) {
      all.won++
      all.beaten = Math.max(all.beaten, people)
      if (kind === 'public') all.open++
    }
    if (ended === 'lost') all.lost++
    all.marks = [...new Set([...all.marks, ...marks])]
  }
  past.days = days.size
  past.busiest = Math.max(0, ...[...days.values()].map(({ size }) => size))
  return past
}
