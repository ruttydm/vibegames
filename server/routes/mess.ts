import { Street } from '../../app/games/notmymess/engine'

/** The server knows who has the junk and where it lands. The TV is the street, and every phone is a room under it. */
export default defineTable('MESS', (code, { tv, solo }) => new Street(code, tv, solo, random), undefined, {
  slug: 'notmymess',
  begin: (street, { size }, now) => street.start(now, size),
  spot: ({ view }) => view.people.some(({ bot }) => bot),
  take: (street, name) => street.moveIn(name)
})
