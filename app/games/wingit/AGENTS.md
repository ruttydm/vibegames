# wingit

Wing It, a bird in a town, in 3D with flat inks: `flight.ts` is how a bird flies (height is speed you saved up; it pulls out
of every dive by itself), `air.ts` the wind and the warm air, `birds.ts` the eight birds, `land.ts` the town with every wall, roof and perch,
`folk.ts` where each person, car and cat is at a given second, `rules.ts` the list, the jobs and all things, `engine.ts` the town, `flock.ts` the
computer's birds, `play.ts` one player's side and what the TV's camera looks at, `view/` only draws. Nothing about people or cars is ever sent:
they are a function of the clock and of their mood. A town changes in one place, `tell()`, on the server and on every screen alike, so something new
is a new kind of `News`. The server trusts no bird: what a screen says goes through `Town.hear()`, which checks distance, speed and weight.
Rules to keep: no clock, no game over, nothing lost; nobody gets hurt; a wall costs a second of dizziness. A lamp post, wire or roof you can see
is one you can sit on. Names of shops and people are jokes, never real ones. After a change in `land.ts` run `tests/wingit.test.ts`: it checks that
nobody stands in the sea or in a wall, and that every bird gets out of a dive
