# liquidwar

The Liquid War engine and bots live in `rust/` and compile to `engine.wasm`. After a change run `bun run engine` and commit both; CI checks that they match.

Its rules, speed, bots and maps follow the original Liquid War 5 exactly, so don't change those; the menus, HUD, cursor and steering are ours. Plays its original recordings from `public/games/liquidwar/`.
