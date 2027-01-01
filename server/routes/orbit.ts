import { Orrery } from '../../app/games/whatgoesaround/engine'
import { SMALL } from '../../app/games/whatgoesaround/worlds'

/** The server flies every ship: what somebody plans is a secret until the engines burn. */
export default defineTable('ORB', (code, { tv, solo }) => new Orrery(code, tv, solo, random), undefined, {
  slug: 'whatgoesaround',
  begin(war, { size }, now) {
    // There is no clock, so a small system keeps it short. Gentle computers give a beginner time to find the buttons.
    war.wild = SMALL
    Object.assign(war.view, { level: 'easy', bots: size - war.view.people.length })
    war.start(now)
  },
  spot: ({ spare }) => !!spare,
  take: (war, name) => war.relieve(name, Date.now()),
  playing: (war, id) => war.person(id)?.out === undefined
})
