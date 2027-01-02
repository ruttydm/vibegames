# auralis

Auralis, one fantasy world that is always on (`world` in the catalog: no rooms, no codes, no TV, not in a game night).
`content/` holds every land, creature, thing, skill, person and quest; `rules.ts` every number; `hero.ts` what somebody is and has, `fight.ts` one
fight (the same from the same seed in the browser, the server and the tests), `errands.ts` the quests, `away.ts` the hunting while you are
away, `regulars.ts` the computer heroes at the inn, `roads.ts` walking, `talk.ts` every message. The server decides everything:
`server/utils/auralis/realm.ts` is the world, `store.ts` the database, `seal.ts` what a guest keeps in the browser, `gate.ts` the sockets. The
world is in the newest copy of the site: after a release the older one writes every hero down and sends its people on, which takes seconds. A hero
has a lease, so two servers never play the same one. `play.ts` is the browser's side,
`stage.ts` paints a fight with layers, light and weather, `ui/` the panels. Rules to keep: nobody ever needs somebody else; no open chat, only
`PHRASES` and `MOODS`; people only fight each other in the arena; nothing here is for sale; whatever goes from one person to another is saved in
one transaction with both (`deal()`), and what needs the database goes one at a time for each player (`slow()`). A guest's hero moves into an
account once, by its tag. `tests/auralis.test.ts` plays every class from level 1 to the end: run it after every change of a number. Look at
a later land with `bun scripts/auralis/hero.ts`, which puts a seasoned hero in your own database. All pictures are paintings: `scripts/auralis/orders.ts`
has the words they were ordered with, `pack.py` cuts and shrinks them into `public/games/auralis/art/` and writes `content/art.json`,
and `map.ts` draws the roads of `content/places.ts` over a map to check them. A new painting follows those words, so it fits the others
