# digin

Dig In, a co-op night shift against zombies, all in pixels: `rules.ts` holds every cost, strength and sentence,
`engine.ts` the nights and days, building and cards, `horde.ts` how the dead walk, bite and fall, `arms.ts` guns, throws, turrets and traps,
`land.ts` the seven places, `flow.ts` the ways in, `helpers.ts` the computer's people (`helper` works on your plans, `architect` makes its
own, only among strangers or when nobody is there). `figures.ts`, `kit.ts`, `ground.ts` and `dark.ts` draw with the brushes of Over the Top,
`view.ts` is the picture, `desk.ts` what the panels read, `hands.ts` keys, mouse and thumbs, `ahead.ts` your own steps before the server has
them, `tunes.ts` the music, `notebook.ts` what this browser remembers (an account can take over in `open()` and `bank()`). Rules to keep:
guns fire by themselves and a player only gives a direction; everything works in range, nobody walks to a bench; what you need comes to where you
dug in: the dead leave it behind (`LEAVES`, as much a night as `purse()` says), in the light it flies to you and the rest comes at dawn, so never ask
for a trip, except to a grave; the day has no clock, except among strangers; only dynamite on the last grave and then the Landlord ends it. It runs in step with `follow`, so a new field goes in
`PLAIN` or `GRIDS`, and `VERSION` goes up when an old save no longer fits. Call `rnd()` only inside a tick. `tests/digin.test.ts` proves that
every gun, side, gift, habit, card, part and zombie does something: a new one needs to pass there
