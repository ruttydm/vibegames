import { Match, PACES, PLAYERS } from '../../app/games/onemorerule/engine'

/** The server plays by the rules, all of them. A TV watches; everyone moves on a screen of their own. */
export default defineTable('RULE', (code, { tv, solo }) => new Match(code, tv, solo, random), undefined, {
  slug: 'onemorerule',
  begin(match, { setup }, now) {
    match.view.pace = PACES.findIndex(({ name }) => name === setup)
    match.start(now)
  },
  // A newcomer joins the side with the fewest people, so first the computer's.
  spot: ({ view }) => view.people.length < PLAYERS
})
