import { Cup, LENGTHS, PLAYERS } from '../../app/games/escargo/engine'

/** The server keeps the clock and fills the matchboxes. A TV shows the garden; everyone steers on a screen of their own. */
export default defineTable('SLOW', (code, { tv, solo }) => new Cup(code, tv, solo, random), undefined, {
  slug: 'escargo',
  begin(cup, { setup }, now) {
    Object.assign(cup.view, { bots: PLAYERS - 1, length: LENGTHS.findIndex(races => races === setup) })
    // Strangers wait less patiently.
    cup.seconds = 30
    cup.start(now)
  },
  over: ({ view }) => view.phase === 'podium',
  spot: ({ spare }) => !!spare,
  take: (cup, name) => cup.climbOn(name, Date.now())
})
