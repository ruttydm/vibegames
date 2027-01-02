# whereonearth

Where on Earth (countries, flags and cities): `engine.ts` holds the rules, `questions.ts` writes every kind of question,
`mind.ts` is what a player knows and how much help they get (everybody gets the same country, not the same help), `places.ts` the distances and
neighbours. `countries.ts` and `cities.ts` hold the names, capitals and facts: only the server may import those, and a flag or plan goes out under a
token (`server/utils/hidden.ts`, `/api/whereonearth/`). The screen knows countries by number, in an order that never changes because browsers keep
an atlas by it. `world.ts` unfolds and projects the map, `map.ts` draws it, `EarthMap.vue` takes the fingers. We follow the UN: 193 members and two observers;
what is disputed is hatched and never asked, and `UNSETTLED`, `NO_CAPITAL`, `NO_FLAG`, `TWINS` and `ODD_BORDERS` keep questions away from a second answer
that somebody could defend. Every fact names an article and words in it: run `bun scripts/whereonearth/facts.ts <folder>` after a change. Where all data
came from, under which licence and how to make it again is in `server/assets/whereonearth/README.md`; wherever a city plan shows, so does the credit to OpenStreetMap
