import { Earth } from '../../app/games/whereonearth/engine'
import { conceal } from '../utils/hidden'

/** The server keeps the names, and with them every answer. A TV shows the map; everyone answers on a screen of their own. */
export default defineTable('MAP', (code, { tv, solo }) => new Earth(code, tv, solo, random, conceal), undefined, {
  slug: 'whereonearth',
  begin(earth, { size }, now) {
    while (earth.view.people.length < size && earth.addBot());
    earth.view.setup = { ...earth.view.setup, length: 8 }
    earth.start(now)
  },
  spot: ({ view }) => view.phase !== 'final' && view.round < view.rounds - 2 && view.people.some(({ bot }) => bot),
  take: (earth, name) => earth.take(name)
})
